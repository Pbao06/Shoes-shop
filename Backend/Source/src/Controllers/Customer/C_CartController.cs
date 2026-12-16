using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using src.DTOs;
using src.Services.Interface;

namespace src.Controllers.Customer
{
    [ApiController]
    [Route("api/cart")]
    [Authorize]
    public class C_CartController : BaseController
    {
        private readonly IC_CartService _cartService;

        public C_CartController(IC_CartService cartService)
        {
            _cartService = cartService;
        }

        [HttpGet("{userId:int}")]
        public async Task<IActionResult> GetCart(int userId)
        {
            var authenticatedUserId = GetAuthenticatedUserId(userId);
            var cart = await _cartService.GetCartAsync(authenticatedUserId);
            return Success(cart, "Lấy giỏ hàng thành công");
        }

        [HttpPost("{userId:int}/add")]
        public async Task<IActionResult> AddToCart(int userId, [FromBody] AddToCartDto dto)
        {
            var authenticatedUserId = GetAuthenticatedUserId(userId);
            var cart = await _cartService.AddToCartAsync(authenticatedUserId, dto);
            return Success(cart, "Thêm sản phẩm vào giỏ hàng thành công", 201);
        }

        [HttpPut("{userId:int}/items/{cartItemId:int}")]
        public async Task<IActionResult> UpdateItem(int userId, int cartItemId, [FromBody] int quantity)
        {
            var authenticatedUserId = GetAuthenticatedUserId(userId);
            var cart = await _cartService.UpdateItemAsync(authenticatedUserId, cartItemId, quantity);
            return Success(cart, "Cập nhật giỏ hàng thành công");
        }

        [HttpDelete("{userId:int}/items/{cartItemId:int}")]
        public async Task<IActionResult> RemoveItem(int userId, int cartItemId)
        {
            var authenticatedUserId = GetAuthenticatedUserId(userId);
            await _cartService.RemoveItemAsync(authenticatedUserId, cartItemId);
            return Success(new { }, "Xóa sản phẩm khỏi giỏ hàng thành công");
        }

        [HttpDelete("{userId:int}/clear")]
        public async Task<IActionResult> ClearCart(int userId)
        {
            var authenticatedUserId = GetAuthenticatedUserId(userId);
            await _cartService.ClearCartAsync(authenticatedUserId);
            return Success(new { }, "Xóa toàn bộ giỏ hàng thành công");
        }
    }
}