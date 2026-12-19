// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {MilestoneEscrow as E} from "../src/MilestoneEscrow.sol";
import {ProjectFactory} from "../src/ProjectFactory.sol";
import {ProjectRights} from "../src/ProjectRights.sol";

contract NativeEscrowTest is Test {
    E e;
    ProjectRights rights;
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address carol = makeAddr("carol");
    address reporter = makeAddr("reporter");
    bool blockPayout;
    uint256 constant UNIT = 0.001 ether;
    uint64 expiry;

    receive() external payable {
        require(!blockPayout);
    }

    function setUp() public {
        vm.warp(100000);
        vm.deal(address(this), 0);
        expiry = uint64(block.timestamp + 1 hours);
        E.Config memory c;
        c.founder = address(this);
        c.reporter = reporter;
        c.name = "Demo";
        c.reviewWindow = 120;
        c.fundingDeadline = expiry;
        c.phases = new E.PhaseConfig[](3);
        for (uint256 i; i < 3; ++i) {
            uint256 target = (i == 0 ? 20 : 40) * UNIT;
            c.phases[i] = E.PhaseConfig(target, target * 60 / 100, uint64(expiry + (i + 1) * 1 hours));
        }
        e = E(new ProjectFactory().createProject(c));
        rights = e.rights();
    }

    function offer(address who, uint256 amount, uint16 units) internal returns (bytes32) {
        uint256[] memory parts = new uint256[](3);
        parts[0] = amount / 5;
        parts[1] = amount * 2 / 5;
        parts[2] = amount - parts[0] - parts[1];
        vm.prank(who);
        return e.offer(parts, units, expiry);
    }

    function deposit(address who, uint256 amount, uint16 units) internal {
        bytes32 id = offer(who, amount, units);
        e.accept(who, id);
        vm.deal(who, amount);
        vm.prank(who);
        e.fund{value: amount}();
    }

    function start() internal {
        deposit(alice, 60 * UNIT, 600);
        deposit(bob, 40 * UNIT, 400);
        e.start();
    }

    function submit() internal {
        e.submitMilestone(keccak256("proof"), "ipfs://proof");
    }

    function approve(address who, uint256 i) internal {
        vm.prank(who);
        e.approve(i);
    }

    function advance() internal {
        vm.warp(e.getMilestone(e.currentMilestone()).reviewEnd);
        e.finalizeMilestone();
    }

    function test_OfferAndExactOverfunding() public {
        bytes32 id = offer(alice, 150 * UNIT, 7000);
        vm.prank(bob);
        vm.expectRevert(E.Unauthorized.selector);
        e.accept(alice, id);
        vm.expectRevert(E.InvalidTerms.selector);
        e.accept(alice, bytes32(0));
        e.accept(alice, id);
        vm.expectRevert(E.InvalidTerms.selector);
        vm.prank(alice);
        e.offer(new uint256[](3), 0, expiry);
        bytes32 bid = offer(bob, 50 * UNIT, 3001);
        vm.expectRevert(ProjectRights.InsufficientRights.selector);
        e.accept(bob, bid);
        vm.deal(alice, 200 * UNIT);
        vm.startPrank(alice);
        vm.expectRevert(E.InvalidTerms.selector);
        e.fund{value: 149 * UNIT}();
        e.fund{value: 150 * UNIT}();
        vm.stopPrank();
        assertGt(e.totalFunded(), e.target());
        assertEq(rights.balanceOf(address(this)), 3000);
    }

    function test_ExpiryFreesRights() public {
        e.accept(alice, offer(alice, UNIT, 10000));
        vm.warp(expiry);
        vm.deal(alice, UNIT);
        vm.prank(alice);
        vm.expectRevert(E.InvalidTerms.selector);
        e.fund{value: UNIT}();
        e.expireOffer(alice);
        assertEq(rights.balanceOf(address(this)), 10000);
    }

    function test_PayableSurvivesStopAndVestsOnlyOnPayment() public {
        start();
        submit();
        approve(bob, 0);
        vm.expectRevert(E.NotPayable.selector);
        e.settle(bob, 0);
        approve(alice, 0);
        vm.expectRevert(E.InvalidDecision.selector);
        approve(alice, 0);
        e.stop();
        vm.prank(bob);
        e.claimRefund();
        assertEq(bob.balance, 32 * UNIT);
        assertEq(rights.balanceOf(bob), 0);
        vm.prank(carol);
        e.settle(bob, 0);
        assertEq(rights.balanceOf(bob), 80);
        assertEq(address(this).balance, 8 * UNIT);
        vm.expectRevert(E.NotPayable.selector);
        e.settle(bob, 0);
        vm.prank(bob);
        vm.expectRevert(E.NoRefund.selector);
        e.claimRefund();
    }

    function test_RejectDoesNotCancelOthers() public {
        start();
        submit();
        approve(alice, 0);
        vm.prank(bob);
        e.reject(0, keccak256("incomplete"));
        vm.prank(bob);
        e.claimRefund();
        assertEq(bob.balance, 40 * UNIT);
        assertEq(rights.balanceOf(address(this)), 9400);
        advance();
        e.settle(alice, 0);
        assertEq(rights.balanceOf(alice), 120);
        assertEq(e.currentMilestone(), 1);
    }

    function test_TimeoutNoApprovalOrLaterParticipation() public {
        start();
        submit();
        approve(alice, 0);
        vm.warp(e.getMilestone(0).reviewEnd);
        vm.expectRevert(E.InvalidDecision.selector);
        approve(bob, 0);
        e.finalizeMilestone();
        submit();
        vm.expectRevert(E.InvalidDecision.selector);
        approve(bob, 1);
        vm.prank(bob);
        e.claimRefund();
        assertEq(bob.balance, 40 * UNIT);
    }

    function test_FailedThresholdVoidsPendingApproval() public {
        start();
        submit();
        approve(bob, 0);
        advance();
        vm.prank(bob);
        e.claimRefund();
        assertEq(bob.balance, 40 * UNIT);
        vm.expectRevert(E.NotPayable.selector);
        e.settle(bob, 0);
    }

    function test_PayoutFailureRollsBackVesting() public {
        start();
        submit();
        approve(alice, 0);
        blockPayout = true;
        vm.expectRevert(E.TransferFailed.selector);
        e.settle(alice, 0);
        assertEq(rights.balanceOf(alice), 0);
        assertEq(e.totalReleased(), 0);
        blockPayout = false;
        e.settle(alice, 0);
    }

    function test_DeadlineAndMissedDelivery() public {
        start();
        vm.warp(e.getMilestone(0).submitDeadline);
        submit();
        approve(alice, 0);
        advance();
        vm.warp(uint256(e.getMilestone(1).submitDeadline) + 1);
        vm.expectRevert(E.WrongState.selector);
        submit();
        e.cancelExpired();
        vm.prank(alice);
        e.claimRefund();
        assertEq(alice.balance, 48 * UNIT);
        assertEq(e.totalPenalties(), 0);
    }

    function test_ReviewReportIsAdvisoryAndImmutable() public {
        start();
        submit();
        bytes32 evidence = keccak256("proof");
        bytes32 digest = sha256("report");
        bytes32 edited = sha256("edited");
        vm.expectRevert(E.Unauthorized.selector);
        e.publishReport(0, evidence, digest);
        vm.startPrank(reporter);
        vm.expectRevert(E.InvalidTerms.selector);
        e.publishReport(0, keccak256("other"), digest);
        e.publishReport(0, evidence, digest);
        vm.expectRevert(E.InvalidTerms.selector);
        e.publishReport(0, evidence, edited);
        vm.stopPrank();
        assertEq(e.getMilestone(0).reportHash, digest);
        assertEq(e.getMilestone(0).approved, 0);
        assertEq(e.committedOf(alice), 0);
        approve(alice, 0);
        assertEq(e.committedOf(bob), 0);
        approve(bob, 0);
        e.settle(bob, 0);
    }

    function test_SparseTranchesAndRightsRounding() public {
        deposit(alice, 60 * UNIT, 100);
        uint256[] memory parts = new uint256[](3);
        parts[1] = 1;
        parts[2] = 2;
        vm.prank(bob);
        bytes32 id = e.offer(parts, 7, expiry);
        e.accept(bob, id);
        vm.deal(bob, 3);
        vm.prank(bob);
        e.fund{value: 3}();
        e.start();
        for (uint256 i; i < 3; ++i) {
            submit();
            approve(alice, i);
            if (i > 0) approve(bob, i);
            advance();
        }
        assertEq(uint8(e.state()), uint8(E.State.Completed));
        e.settle(bob, 2);
        assertEq(rights.balanceOf(bob), 4);
        e.settle(bob, 1);
        assertEq(rights.balanceOf(bob), 7);
        assertEq(e.refundableOf(bob), 0);
        vm.prank(bob);
        vm.expectRevert(E.NoRefund.selector);
        e.claimRefund();
    }

    function test_CancelBeforeThresholdProtectsPendingInvestor() public {
        start();
        submit();
        approve(bob, 0);
        assertEq(e.refundableOf(bob), 0);
        e.stop();
        assertEq(e.refundableOf(bob), 40 * UNIT);
        vm.prank(bob);
        e.claimRefund();
        assertEq(bob.balance, 40 * UNIT);
        assertEq(e.totalPenalties(), 0);
    }

    function test_SuccessfulReviewTimeoutBeforeFinalization() public {
        start();
        submit();
        approve(alice, 0);
        vm.warp(e.getMilestone(0).reviewEnd);
        assertEq(e.refundableOf(bob), 40 * UNIT);
        assertEq(e.refundableOf(alice), 0);
        vm.prank(bob);
        e.claimRefund();
        e.finalizeMilestone();
        assertEq(bob.balance, 40 * UNIT);
    }

    function test_FeeRoundsDownAndNoRightsForFees() public {
        deposit(alice, 19, 1);
        e.start();
        vm.prank(alice);
        e.withdraw(0);
        assertEq(alice.balance, 19);
        assertEq(e.totalPenalties(), 0);
        assertEq(rights.balanceOf(alice), 0);
        assertEq(rights.balanceOf(address(this)), 10000);
    }

    function testFuzz_PhaseFeesOnUncommittedOnly(uint8 seed, uint96 raw) public {
        uint256 phase = bound(seed, 0, 2);
        uint256 amount = bound(raw, 60 * UNIT, 1 ether);
        deposit(alice, amount, 333);
        e.start();
        uint256 committed;
        for (uint256 i; i < phase; ++i) {
            submit();
            approve(alice, i);
            advance();
            committed += i == 0 ? amount / 5 : amount * 2 / 5;
        }
        uint256 rate = phase == 0 ? 500 : phase == 1 ? 300 : 100;
        uint256 expected = (amount - committed) * rate / 10000;
        (uint256 refund, uint256 fee) = e.withdrawalQuote(alice);
        assertEq(fee, expected);
        assertEq(refund, amount - committed - expected);
        vm.prank(alice);
        e.withdraw(phase);
        assertEq(alice.balance, refund);
        assertEq(e.totalPenalties(), expected);
        assertEq(rights.balanceOf(alice), 0);
        vm.prank(bob);
        e.claimFees();
        assertEq(address(this).balance, expected);
        vm.expectRevert(E.NotPayable.selector);
        e.claimFees();
        vm.prank(alice);
        vm.expectRevert(E.NoRefund.selector);
        e.withdraw(phase);
        for (uint256 i; i < phase; ++i) {
            e.settle(alice, i);
        }
        assertEq(rights.balanceOf(alice), 333 * committed / amount);
        assertEq(rights.reserved(alice), 0);
        assertEq(address(e).balance, 0);
        assertEq(e.totalReleased() + e.totalRefunded() + e.feesClaimed(), amount);
    }

    function testFuzz_ThreeInvestorConservation(uint96 b, uint96 c, uint8 mask) public {
        deposit(alice, 60 * UNIT, 600);
        uint256 amountB = bound(b, 5, 1 ether);
        uint256 amountC = bound(c, 5, 1 ether);
        deposit(bob, amountB, 100);
        deposit(carol, amountC, 100);
        e.start();
        submit();
        if (mask & 1 != 0) approve(alice, 0);
        if (mask & 2 != 0) approve(bob, 0);
        if (mask & 4 != 0) approve(carol, 0);
        advance();
        if (e.state() == E.State.Active) e.stop();
        address[3] memory users = [alice, bob, carol];
        uint256[3] memory amounts = [60 * UNIT, amountB, amountC];
        uint256 approvedTotal;
        for (uint256 i; i < 3; ++i) {
            if ((mask >> i) & 1 != 0) approvedTotal += amounts[i] / 5;
        }
        for (uint256 i; i < 3; ++i) {
            address who = users[i];
            uint256 due = approvedTotal >= 12 * UNIT && (mask >> i) & 1 != 0 ? amounts[i] / 5 : 0;
            vm.prank(who);
            e.claimRefund();
            assertEq(who.balance, amounts[i] - due);
            if (due > 0) e.settle(who, 0);
            assertEq(e.totalReleased() + e.totalRefunded() + address(e).balance, e.totalFunded());
        }
        assertEq(address(e).balance, 0);
        assertEq(address(this).balance, e.totalReleased());
    }

    function test_DemoPaymentAndProtectedExitThroughCompletion() public {
        start();
        assertEq(e.totalFunded(), 0.1 ether);
        for (uint256 i; i < 3; ++i) {
            submit();
            if (i == 0) approve(bob, i);
            if (i == 1) {
                vm.prank(bob);
                e.reject(i, keccak256("insufficient-evidence"));
                assertEq(e.refundableOf(bob), 0.032 ether);
                vm.prank(bob);
                e.claimRefund();
                assertEq(rights.balanceOf(bob), 80);
                assertEq(rights.reserved(bob), 0);
            }
            approve(alice, i);
            e.settle(alice, i);
            if (i == 0) e.settle(bob, i);
            advance();
        }
        assertEq(uint8(e.state()), uint8(E.State.Completed));
        assertEq(e.totalPenalties(), 0);
        assertEq(e.totalReleased(), 0.068 ether);
        assertEq(rights.balanceOf(alice), 600);
        assertEq(rights.balanceOf(address(this)), 9320);
        assertEq(address(e).balance, 0);
        assertEq(bob.balance, 0.032 ether);
    }

    function test_FounderAndInvestorActionsStaySeparate() public {
        vm.expectRevert(E.InvalidTerms.selector);
        offer(address(this), UNIT, 1);
        deposit(alice, 60 * UNIT, 600);
        vm.startPrank(bob);
        vm.expectRevert(E.Unauthorized.selector);
        e.start();
        vm.expectRevert(E.Unauthorized.selector);
        e.stop();
        vm.expectRevert(ProjectRights.OnlyEscrow.selector);
        rights.update(alice, 0, 0);
        vm.warp(expiry);
        e.start();
        vm.expectRevert(E.Unauthorized.selector);
        e.submitMilestone(keccak256("proof"), "ipfs://proof");
        vm.stopPrank();
        submit();
        vm.expectRevert(E.InvalidDecision.selector);
        approve(bob, 0);
    }

    function test_OfferReplacementRequiresFreshAcceptance() public {
        bytes32 oldId = offer(alice, UNIT, 10);
        bytes32 id = offer(alice, 2 * UNIT, 15);
        vm.expectRevert(E.InvalidTerms.selector);
        e.accept(alice, oldId);
        e.accept(alice, id);
        vm.deal(alice, 4 * UNIT);
        vm.startPrank(alice);
        e.fund{value: 2 * UNIT}();
        vm.expectRevert(E.InvalidTerms.selector);
        e.fund{value: 2 * UNIT}();
        vm.stopPrank();
        assertEq(e.totalFunded(), 2 * UNIT);
    }

    function test_SinglePhaseFeeAndUnsupportedPhase() public {
        E.Config memory c;
        c.founder = address(this);
        c.fundingDeadline = expiry;
        c.reviewWindow = 120;
        c.phases = new E.PhaseConfig[](1);
        c.phases[0] = E.PhaseConfig(UNIT, UNIT, expiry + 1 hours);
        E single = new E(c);
        assertEq(single.exitRateBps(0), 500);
        vm.expectRevert(E.InvalidTerms.selector);
        single.exitRateBps(1);
    }

    function test_NoFeeWithdrawalDuringReviewOrAfterMissedDeadline() public {
        start();
        submit();
        vm.prank(alice);
        vm.expectRevert(E.WrongState.selector);
        e.withdraw(0);
        approve(alice, 0);
        advance();
        vm.warp(uint256(e.getMilestone(1).submitDeadline) + 1);
        (uint256 refund, uint256 fee) = e.withdrawalQuote(alice);
        assertEq(refund + fee, 0);
        assertEq(e.refundableOf(alice), 48 * UNIT);
        vm.prank(alice);
        e.claimRefund();
        assertEq(e.totalPenalties(), 0);
    }

    function test_ApprovalAtLastSecondSurvivesDelayedFinalization() public {
        start();
        submit();
        vm.warp(uint256(e.getMilestone(0).reviewEnd) - 1);
        vm.expectRevert(E.WrongState.selector);
        e.finalizeMilestone();
        approve(alice, 0);
        vm.warp(uint256(e.getMilestone(0).reviewEnd) + 1);
        e.finalizeMilestone();
        e.settle(alice, 0);
        assertEq(e.totalReleased(), 12 * UNIT);
    }
}
