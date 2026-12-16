using src.DTOs;

namespace src.Services.Interface
{
    public interface IC_CartService
    {
        Task<CartDto> GetCartAsync(int authenticatedUserId);
        Task<CartDto> AddToCartAsync(int authenticatedUserId, AddToCartDto dto);
        Task<CartDto> UpdateItemAsync(int authenticatedUserId, int cartItemId, int quantity);
        Task RemoveItemAsync(int authenticatedUserId, int cartItemId);
        Task ClearCartAsync(int authenticatedUserId);
    }
}