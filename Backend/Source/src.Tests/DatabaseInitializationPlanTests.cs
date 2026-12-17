using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using src.Data;
using Xunit;

namespace src.Tests;

public sealed class DatabaseInitializationPlanTests
{
    [Fact]
    public void RemoteTestingDatabaseRequiresExplicitOptIn()
    {
        var configuration = CreateConfiguration(
            ("ConnectionStrings:Testing", "Server=mysql.example;Port=3306;Database=shoes_test"),
            ("Database:SeedSampleData", "true"));

        var exception = Assert.Throws<InvalidOperationException>(
            () => DatabaseInitializationPlan.Create(configuration, CreateEnvironment("Testing")));

        Assert.Contains("Database:AllowRemoteTesting", exception.Message);
    }

    [Fact]
    public void RemoteTestingDatabaseCanRunMigrationsAndSeedWhenOptedIn()
    {
        var configuration = CreateConfiguration(
            ("ConnectionStrings:Testing", "Server=mysql.example;Port=3306;Database=shoes_test"),
            ("Database:SeedSampleData", "true"),
            ("Database:AllowRemoteTesting", "true"));

        var plan = DatabaseInitializationPlan.Create(configuration, CreateEnvironment("Testing"));

        Assert.False(plan.ResetOnStartup);
        Assert.True(plan.SeedSampleData);
    }

    [Fact]
    public void RemoteTestingResetRequiresExplicitRemoteResetOptIn()
    {
        var configuration = CreateConfiguration(
            ("ConnectionStrings:Testing", "Server=mysql.example;Port=3306;Database=shoes_test"),
            ("Database:ResetOnStartup", "true"),
            ("Database:SeedSampleData", "true"),
            ("Database:AllowRemoteTesting", "true"),
            ("Database:ResetTarget:Host", "mysql.example"),
            ("Database:ResetTarget:Port", "3306"),
            ("Database:ResetTarget:Name", "shoes_test"));

        var exception = Assert.Throws<InvalidOperationException>(
            () => DatabaseInitializationPlan.Create(configuration, CreateEnvironment("Testing")));

        Assert.Contains("Database:ResetTarget:AllowRemote", exception.Message);
    }

    [Fact]
    public void RemoteTestingResetRequiresExactTargetMatch()
    {
        var configuration = CreateConfiguration(
            ("ConnectionStrings:Testing", "Server=mysql.example;Port=3306;Database=shoes_test"),
            ("Database:ResetOnStartup", "true"),
            ("Database:SeedSampleData", "true"),
            ("Database:AllowRemoteTesting", "true"),
            ("Database:ResetTarget:AllowRemote", "true"),
            ("Database:ResetTarget:Host", "other.example"),
            ("Database:ResetTarget:Port", "3306"),
            ("Database:ResetTarget:Name", "shoes_test"));

        var exception = Assert.Throws<InvalidOperationException>(
            () => DatabaseInitializationPlan.Create(configuration, CreateEnvironment("Testing")));

        Assert.Contains("does not match", exception.Message);
    }

    [Fact]
    public void RemoteTestingResetIsAllowedWhenExplicitlyTargeted()
    {
        var configuration = CreateConfiguration(
            ("ConnectionStrings:Testing", "Server=mysql.example;Port=3306;Database=shoes_test"),
            ("Database:ResetOnStartup", "true"),
            ("Database:SeedSampleData", "true"),
            ("Database:AllowRemoteTesting", "true"),
            ("Database:ResetTarget:AllowRemote", "true"),
            ("Database:ResetTarget:Host", "mysql.example"),
            ("Database:ResetTarget:Port", "3306"),
            ("Database:ResetTarget:Name", "shoes_test"));

        var plan = DatabaseInitializationPlan.Create(configuration, CreateEnvironment("Testing"));

        Assert.True(plan.ResetOnStartup);
        Assert.True(plan.SeedSampleData);
    }

    [Fact]
    public void ProductionRejectsResetAndSeedEvenWhenRemoteResetIsConfigured()
    {
        var configuration = CreateConfiguration(
            ("Database:ResetOnStartup", "true"),
            ("Database:SeedSampleData", "true"),
            ("Database:ResetTarget:AllowRemote", "true"));

        var exception = Assert.Throws<InvalidOperationException>(
            () => DatabaseInitializationPlan.Create(configuration, CreateEnvironment("Production")));

        Assert.Contains("only in Development or Testing", exception.Message);
    }

    [Fact]
    public void DevelopmentStillRequiresLoopbackHost()
    {
        var configuration = CreateConfiguration(
            ("ConnectionStrings:Development", "Server=mysql.example;Port=3306;Database=shoes_dev"));

        var exception = Assert.Throws<InvalidOperationException>(
            () => DatabaseInitializationPlan.Create(configuration, CreateEnvironment("Development")));

        Assert.Contains("Development must use a local MySQL host", exception.Message);
    }

    private static IConfiguration CreateConfiguration(params (string Key, string Value)[] values)
    {
        return new ConfigurationBuilder()
            .AddInMemoryCollection(values.ToDictionary(item => item.Key, item => (string?)item.Value))
            .Build();
    }

    private static IHostEnvironment CreateEnvironment(string environmentName)
    {
        return new TestHostEnvironment
        {
            EnvironmentName = environmentName,
            ApplicationName = "src.Tests",
            ContentRootPath = AppContext.BaseDirectory,
            ContentRootFileProvider = new NullFileProvider()
        };
    }

    private sealed class TestHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = string.Empty;
        public string ApplicationName { get; set; } = string.Empty;
        public string ContentRootPath { get; set; } = string.Empty;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}
