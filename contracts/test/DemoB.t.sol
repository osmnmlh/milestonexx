// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {MilestoneEscrow as Escrow} from "../src/MilestoneEscrow.sol";

/// Pinned read-only testnet snapshot. No wallet, private key or broadcast.
contract DemoBTest is Test {
    Escrow constant B = Escrow(0xB7fB964D01Bf815975C9932C87705060a9929783);
    Escrow constant A = Escrow(0xD4B042cf38dcE11cc6Ed9a621C2BA76d5Ae9b693);

    function _deposit(address investor, uint256 unit, uint16 rights) private {
        uint256[] memory amounts = new uint256[](3);
        amounts[0] = unit;
        amounts[1] = 2 * unit;
        amounts[2] = 2 * unit;
        uint64 deadline = B.fundingDeadline();
        address owner = B.founder();
        vm.deal(investor, 5 * unit);
        vm.prank(investor);
        bytes32 id = B.offer(amounts, rights, deadline);
        vm.prank(owner);
        B.accept(investor, id);
        vm.prank(investor);
        B.fund{value: 5 * unit}();
    }

    function testFork_B_RejectAndRefund() public {
        string memory rpc = vm.envOr("DEMO_FORK_RPC", string(""));
        if (bytes(rpc).length == 0) {
            vm.skip(true);
            return;
        }
        vm.createSelectFork(rpc, 89489247);
        assertEq(block.chainid, 10143);
        assertEq(B.name(), "MileStoneX B");
        assertEq(B.totalFunded(), 0);
        address owner = B.founder();
        address first = makeAddr("demo-one");
        address second = makeAddr("demo-two");
        _deposit(first, 0.012 ether, 600);
        _deposit(second, 0.008 ether, 400);
        vm.prank(owner);
        B.start();
        string memory uri =
            "https://github.com/osmnmlh/milestonex-demo-project/commit/be6336dafa816c5e3ec040aa88f10ade0d870389";
        vm.prank(owner);
        B.submitMilestone(keccak256(bytes(uri)), uri);
        vm.prank(first);
        B.approve(0);
        vm.prank(second);
        B.approve(0);
        B.settle(first, 0);
        B.settle(second, 0);
        vm.warp(B.getMilestone(0).reviewEnd);
        B.finalizeMilestone();
        uri =
            "https://github.com/osmnmlh/milestonex-demo-project/commit/5bf325830ec85c8c19b97566c1efa774fe3f00b1";
        vm.prank(owner);
        B.submitMilestone(keccak256(bytes(uri)), uri);
        vm.prank(second);
        B.reject(1, keccak256("incomplete"));
        vm.prank(second);
        B.claimRefund();
        vm.prank(first);
        B.approve(1);
        B.settle(first, 1);
        assertEq(second.balance, 0.032 ether);
        assertEq(B.rights().balanceOf(second), 80);
        assertEq(B.totalPenalties(), 0);
        assertEq(B.totalReleased(), 0.044 ether);
        assertEq(address(B).balance, 0.024 ether);
        assertEq(A.totalFunded(), 0);
    }
}
