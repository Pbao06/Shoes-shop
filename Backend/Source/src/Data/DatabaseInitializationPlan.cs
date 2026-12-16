using System.Net;
using MySqlConnector;

namespace src.Data;

public sealed record DatabaseInitializationPlan(
    string ConnectionString,
    bool ResetOnStartup,
    bool SeedSampleData)
{
    public static DatabaseInitializationPlan Create(
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        var isDevelopment = environment.IsDevelopment();
        var isTesting = environment.IsEnvironment("Testing");
        var isProduction = environment.IsProduction();

        if (!isDevelopment && !isTesting && !isProduction)
            throw new InvalidOperationException(
                $"Unsupported ASP.NET Core environment '{environment.EnvironmentName}'.");

        var resetOnStartup = configuration.GetValue<bool>("Database:ResetOnStartup");
        var seedSampleData = configuration.GetValue<bool>("Database:SeedSampleData");
        var isNonProduction = isDevelopment || isTesting;

        if (!isNonProduction && (resetOnStartup || seedSampleData))
            throw new InvalidOperationException(
                "Database reset and sample seeding are allowed only in Development or Testing.");

        if (resetOnStartup && !seedSampleData)
            throw new InvalidOperationException(
                "Database:SeedSampleData must be enabled when Database:ResetOnStartup is enabled.");

        var connectionStringName = isDevelopment
            ? "Development"
            : isTesting
                ? "Testing"
                : "Production";
        var connectionString = configuration.GetConnectionString(connectionStringName);
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException(
                $"ConnectionStrings:{connectionStringName} must be configured for the {environment.EnvironmentName} environment.");

        if (isNonProduction)
        {
            ValidateLocalTarget(
                configuration,
                environment.EnvironmentName,
                connectionString,
                resetOnStartup);
        }

        return new DatabaseInitializationPlan(
            connectionString,
            resetOnStartup,
            seedSampleData);
    }

    private static void ValidateLocalTarget(
        IConfiguration configuration,
        string environmentName,
        string connectionString,
        bool resetOnStartup)
    {
        var connection = new MySqlConnectionStringBuilder(connectionString);
        var expectedSuffix = environmentName.Equals("Development", StringComparison.OrdinalIgnoreCase)
            ? "_dev"
            : "_test";

        if (!IsLoopbackHost(connection.Server))
            throw new InvalidOperationException(
                $"{environmentName} must use a local MySQL host before database initialization.");

        if (string.IsNullOrWhiteSpace(connection.Database)
            || !connection.Database.EndsWith(expectedSuffix, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                $"{environmentName} must use a database name ending in '{expectedSuffix}'.");
        }

        if (!resetOnStartup)
            return;

        var resetTargetHost = configuration["Database:ResetTarget:Host"];
        var resetTargetName = configuration["Database:ResetTarget:Name"];
        var resetTargetPort = configuration.GetValue<uint?>("Database:ResetTarget:Port");
        if (string.IsNullOrWhiteSpace(resetTargetHost)
            || string.IsNullOrWhiteSpace(resetTargetName)
            || !resetTargetPort.HasValue)
            throw new InvalidOperationException(
                "Database:ResetTarget:Host, Database:ResetTarget:Port, and Database:ResetTarget:Name are required when reset is enabled.");

        if (!string.Equals(connection.Server, resetTargetHost, StringComparison.OrdinalIgnoreCase)
            || connection.Port != resetTargetPort.Value
            || !string.Equals(connection.Database, resetTargetName, StringComparison.Ordinal))
        {
            throw new InvalidOperationException(
                "The configured database connection does not match the explicitly approved reset target.");
        }
    }

    private static bool IsLoopbackHost(string host)
    {
        return host.Equals("localhost", StringComparison.OrdinalIgnoreCase)
            || (IPAddress.TryParse(host, out var address) && IPAddress.IsLoopback(address));
    }
}
