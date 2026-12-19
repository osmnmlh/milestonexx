// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// Non-transferable project units. Reservations reduce the founder's free allocation.
/// Only settlement vests investor units. These testnet units do not represent equity.
contract ProjectRights {
    uint256 public constant totalSupply = 10_000;
    uint8 public constant decimals = 0;
    string public constant symbol = "MXR";
    address public immutable escrow;
    address public immutable founder;
    mapping(address => uint256) public balanceOf;
    mapping(address => uint256) public reserved;

    error OnlyEscrow();
    error InsufficientRights();
    event Allocation(address indexed investor, uint256 reservedUnits, uint256 vestedUnits);

    constructor(address owner) {
        escrow = msg.sender;
        founder = owner;
        balanceOf[owner] = totalSupply;
    }

    /// Set outstanding reservation and cumulative vested balance in one operation.
    function update(address investor, uint256 allocation, uint256 vested) external {
        if (msg.sender != escrow) revert OnlyEscrow();
        uint256 old = reserved[investor] + balanceOf[investor];
        uint256 available = balanceOf[founder] + old;
        if (
            investor == founder || allocation > available || vested < balanceOf[investor]
                || vested > allocation
        ) {
            revert InsufficientRights();
        }
        balanceOf[founder] = available - allocation;
        reserved[investor] = allocation - vested;
        balanceOf[investor] = vested;
        emit Allocation(investor, allocation - vested, vested);
    }
}
