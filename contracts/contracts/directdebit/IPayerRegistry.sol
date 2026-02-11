// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title IPayerRegistry
/// @notice Interface for PayerRegistry contract
/// @dev Used by PaymentRequestQueue to record payments and check payer status
interface IPayerRegistry {
    /// @notice Check if an address is a registered payer
    /// @param payer Address to check
    /// @return True if registered
    function isRegisteredPayer(address payer) external view returns (bool);

    /// @notice Check if a payer is verified
    /// @param payer Address to check
    /// @return True if verified
    function isVerifiedPayer(address payer) external view returns (bool);

    /// @notice Check if a payer is active
    /// @param payer Address to check
    /// @return True if active
    function isActivePayer(address payer) external view returns (bool);

    /// @notice Record a payment for a payer
    /// @dev Enforces spending limits and updates payment history
    /// @param payer Address of the payer
    /// @param currency Address of the token used
    /// @param amount Amount paid in token's smallest unit
    function recordPayment(
        address payer,
        address currency,
        uint256 amount
    ) external;

    /// @notice Get remaining daily spending limit
    /// @param payer Address of the payer
    /// @param currency Address of the token
    /// @return Remaining amount that can be spent today
    function getRemainingDailyLimit(
        address payer,
        address currency
    ) external view returns (uint256);

    /// @notice Get remaining monthly spending limit
    /// @param payer Address of the payer
    /// @param currency Address of the token
    /// @return Remaining amount that can be spent this month
    function getRemainingMonthlyLimit(
        address payer,
        address currency
    ) external view returns (uint256);
}
