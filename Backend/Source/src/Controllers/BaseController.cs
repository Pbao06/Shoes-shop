using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;
using src.Middleware;

namespace src.Controllers;

[ApiController]
[Route("api/[controller]")]
public class BaseController : ControllerBase
{
    protected int GetAuthenticatedUserId(int requestedUserId)
    {
        var claimValue = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(claimValue, out var authenticatedUserId))
            throw new UnauthorizedError("Không thể xác định người dùng đã xác thực.");

        if (requestedUserId != authenticatedUserId)
            throw new ForbiddenError("Bạn không có quyền truy cập dữ liệu người dùng này.");

        return authenticatedUserId;
    }

    protected IActionResult Success<T>(T data, string message = "Thành công", int statusCode = 200)
    {
        return StatusCode(statusCode, new
        {
            success = true,
            message,
            data
        });
    }
}
