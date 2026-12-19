// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {ProjectRights} from "./ProjectRights.sol";

/// Native test MON escrow. No investor enumeration, pooled vote or admin sweep.
contract MilestoneEscrow is ReentrancyGuard {
    enum State {
        Funding,
        Active,
        Review,
        Completed,
        Cancelled
    }

    struct PhaseConfig {
        uint256 target;
        uint256 minimum;
        uint64 submitDeadline;
    }

    struct Config {
        string name;
        address founder;
        address reporter;
        uint64 fundingDeadline;
        uint64 reviewWindow;
        PhaseConfig[] phases;
    }

    struct Milestone {
        uint256 target;
        uint256 minimum;
        uint256 approved;
        uint64 submitDeadline;
        uint64 reviewEnd;
        bytes32 evidenceHash;
        bytes32 reportHash;
        string evidenceURI;
    }

    struct Agreement {
        bytes32 id;
        uint256 total;
        uint256 authorized;
        uint256 paid;
        uint256 next;
        uint64 expiry;
        uint16 units;
        bool accepted;
        bool funded;
        bool exited;
    }
    string public name;
    address public immutable founder;
    address public immutable reporter;
    ProjectRights public immutable rights;
    uint64 public immutable fundingDeadline;
    uint64 public immutable reviewWindow;
    uint256 public immutable target;
    State public state;
    uint256 public currentMilestone;
    uint256 public totalFunded;
    uint256 public totalReleased;
    uint256 public totalRefunded;
    uint256 public totalPenalties;
    uint256 public feesClaimed;
    uint256 public backerCount;
    Milestone[] private phases;
    mapping(address => Agreement) public agreements;
    mapping(address => uint256[]) private tranches;
    mapping(address => mapping(uint256 => bool)) public approved;
    mapping(address => mapping(uint256 => bool)) public settled;
    mapping(address => uint256) private refundCredit;

    error Unauthorized();
    error InvalidTerms();
    error WrongState();
    error InvalidDecision();
    error NotPayable();
    error NoRefund();
    error TransferFailed();

    event Offered(address indexed investor, bytes32 indexed id, uint256 total, uint16 units, uint64 expiry);
    event Accepted(address indexed investor, bytes32 indexed id);
    event Expired(address indexed investor, bytes32 indexed id);
    event Funded(address indexed investor, uint256 amount);
    event StateChanged(State state, uint256 indexed phase);
    event EvidenceSubmitted(uint256 indexed phase, bytes32 evidenceHash, string uri, uint64 reviewEnd);
    event ReportPublished(uint256 indexed phase, bytes32 evidenceHash, bytes32 reportHash);
    event Approved(address indexed investor, uint256 indexed phase, uint256 amount, uint256 cumulative);
    event Rejected(address indexed investor, uint256 indexed phase, bytes32 reason);
    event Paid(address indexed investor, uint256 indexed phase, uint256 amount, uint256 vested);
    event Exited(address indexed investor, uint256 refund, uint256 fee);
    event Refunded(address indexed investor, uint256 amount);
    event FeesClaimed(uint256 amount);

    modifier onlyFounder() {
        if (msg.sender != founder) revert Unauthorized();
        _;
    }

    constructor(Config memory c) {
        if (
            c.founder == address(0) || c.reporter == c.founder || c.fundingDeadline <= block.timestamp
                || c.reviewWindow == 0 || c.phases.length == 0
        ) revert InvalidTerms();
        name = c.name;
        founder = c.founder;
        reporter = c.reporter;
        fundingDeadline = c.fundingDeadline;
        reviewWindow = c.reviewWindow;
        rights = new ProjectRights(c.founder);
        uint256 sum;
        uint256 previous = c.fundingDeadline;
        for (uint256 i; i < c.phases.length; ++i) {
            PhaseConfig memory p = c.phases[i];
            if (
                p.target == 0 || p.minimum == 0 || p.submitDeadline <= previous
                    || uint256(p.submitDeadline) + c.reviewWindow > type(uint64).max
            ) revert InvalidTerms();
            previous = uint256(p.submitDeadline) + c.reviewWindow;
            sum += p.target;
            Milestone storage m = phases.push();
            m.target = p.target;
            m.minimum = p.minimum;
            m.submitDeadline = p.submitDeadline;
        }
        target = sum;
    }

    function getMilestone(uint256 i) external view returns (Milestone memory) {
        return phases[i];
    }

    function milestoneCount() external view returns (uint256) {
        return phases.length;
    }

    function getTranches(address who) external view returns (uint256[] memory) {
        return tranches[who];
    }

    function offer(uint256[] calldata parts, uint16 units, uint64 expiry) external returns (bytes32 id) {
        Agreement storage a = agreements[msg.sender];
        if (
            state != State.Funding || msg.sender == founder || a.accepted || expiry <= block.timestamp
                || expiry > fundingDeadline || units > 10000 || parts.length != phases.length
        ) revert InvalidTerms();
        uint256 sum;
        uint256 first = parts.length;
        for (uint256 i; i < parts.length; ++i) {
            sum += parts[i];
            if (first == parts.length && parts[i] != 0) first = i;
        }
        if (sum == 0) revert InvalidTerms();
        id = keccak256(abi.encode(block.chainid, address(this), msg.sender, parts, units, expiry));
        tranches[msg.sender] = parts;
        a.id = id;
        a.total = sum;
        a.next = first;
        a.expiry = expiry;
        a.units = units;
        emit Offered(msg.sender, id, sum, units, expiry);
    }

    function accept(address who, bytes32 expectedId) external onlyFounder {
        Agreement storage a = agreements[who];
        if (state != State.Funding || a.accepted || a.id != expectedId || block.timestamp >= a.expiry) {
            revert InvalidTerms();
        }
        a.accepted = true;
        rights.update(who, a.units, 0);
        emit Accepted(who, a.id);
    }

    function expireOffer(address who) external {
        Agreement storage a = agreements[who];
        if (a.id == 0 || a.funded || (state == State.Funding && block.timestamp < a.expiry)) {
            revert InvalidTerms();
        }
        if (a.accepted) rights.update(who, 0, 0);
        emit Expired(who, a.id);
        delete agreements[who];
        delete tranches[who];
    }

    function fund() external payable {
        Agreement storage a = agreements[msg.sender];
        if (
            state != State.Funding || !a.accepted || a.funded || msg.value != a.total
                || block.timestamp >= a.expiry
        ) {
            revert InvalidTerms();
        }
        a.funded = true;
        totalFunded += msg.value;
        ++backerCount;
        emit Funded(msg.sender, msg.value);
    }

    function _state(State s) private {
        state = s;
        emit StateChanged(s, currentMilestone);
    }

    function start() external {
        if (state != State.Funding || totalFunded == 0 || block.timestamp > phases[0].submitDeadline) {
            revert WrongState();
        }
        if (msg.sender != founder && block.timestamp < fundingDeadline) revert Unauthorized();
        _state(State.Active);
    }

    function stop() external onlyFounder {
        if (state == State.Cancelled || state == State.Completed) revert WrongState();
        _state(State.Cancelled);
    }

    function cancelExpired() external {
        if (
            (state != State.Active && state != State.Funding)
                || block.timestamp <= phases[currentMilestone].submitDeadline
        ) revert WrongState();
        _state(State.Cancelled);
    }

    function submitMilestone(bytes32 digest, string calldata uri) external onlyFounder {
        Milestone storage m = phases[currentMilestone];
        if (state != State.Active || block.timestamp > m.submitDeadline) revert WrongState();
        if (digest == 0 || bytes(uri).length == 0) revert InvalidTerms();
        m.evidenceHash = digest;
        m.evidenceURI = uri;
        m.reviewEnd = uint64(block.timestamp) + reviewWindow;
        _state(State.Review);
        emit EvidenceSubmitted(currentMilestone, digest, uri, m.reviewEnd);
    }

    /// Optional write-once advisory commitment. No report is needed to decide.
    function publishReport(uint256 i, bytes32 evidence, bytes32 digest) external {
        if (msg.sender != reporter) revert Unauthorized();
        Milestone storage m = phases[i];
        if (
            state != State.Review || i != currentMilestone || block.timestamp >= m.reviewEnd
                || evidence != m.evidenceHash || digest == 0 || m.reportHash != 0
        ) revert InvalidTerms();
        m.reportHash = digest;
        emit ReportPublished(i, evidence, digest);
    }

    function _eligible(uint256 i) private view {
        Agreement storage a = agreements[msg.sender];
        if (
            state != State.Review || i != currentMilestone || block.timestamp >= phases[i].reviewEnd
                || !a.funded || a.exited || a.next != i
        ) revert InvalidDecision();
    }

    function approve(uint256 i) external {
        _eligible(i);
        Agreement storage a = agreements[msg.sender];
        uint256[] storage parts = tranches[msg.sender];
        uint256 amount = parts[i];
        // Skip only this investor's zero-value phases.
        uint256 next = i + 1;
        while (next < parts.length && parts[next] == 0) ++next;
        a.next = next;
        a.authorized += amount;
        approved[msg.sender][i] = true;
        phases[i].approved += amount;
        emit Approved(msg.sender, i, amount, phases[i].approved);
    }

    function reject(uint256 i, bytes32 reason) external {
        _eligible(i);
        emit Rejected(msg.sender, i, reason);
        _exit(msg.sender, 0);
    }

    function finalizeMilestone() external {
        Milestone storage m = phases[currentMilestone];
        if (state != State.Review || block.timestamp < m.reviewEnd) revert WrongState();
        if (m.approved < m.minimum) {
            _state(State.Cancelled);
        } else if (currentMilestone + 1 == phases.length) {
            _state(State.Completed);
        } else {
            ++currentMilestone;
            _state(State.Active);
        }
    }

    /// Earlier successful phases are final. Only the current phase may be below minimum.
    function committedOf(address who) public view returns (uint256 amount) {
        amount = agreements[who].authorized;
        uint256 i = currentMilestone;
        if (approved[who][i] && phases[i].approved < phases[i].minimum) amount -= tranches[who][i];
    }

    function _units(Agreement storage a, uint256 amount) private view returns (uint256) {
        return Math.mulDiv(a.units, amount, a.total);
    }

    function settle(address who, uint256 i) external nonReentrant {
        if (!approved[who][i] || settled[who][i] || phases[i].approved < phases[i].minimum) {
            revert NotPayable();
        }
        Agreement storage a = agreements[who];
        settled[who][i] = true;
        uint256 amount = tranches[who][i];
        a.paid += amount;
        totalReleased += amount;
        uint256 vested = _units(a, a.paid);
        rights.update(who, a.exited ? _units(a, committedOf(who)) : a.units, vested);
        emit Paid(who, i, amount, vested);
        _pay(founder, amount);
    }

    function exitRateBps(uint256 i) public view returns (uint256) {
        uint256 n = phases.length;
        if (i >= n) revert InvalidTerms();
        return n == 1 ? 500 : 500 - 400 * i / (n - 1);
    }

    function _timeout(Agreement storage a) private view returns (bool) {
        if (a.next < currentMilestone) return true;
        Milestone storage m = phases[currentMilestone];
        return state == State.Review && block.timestamp >= m.reviewEnd
            && (a.next == currentMilestone || m.approved < m.minimum);
    }

    function _protected(Agreement storage a) private view returns (bool) {
        return state == State.Cancelled || state == State.Completed || _timeout(a)
            || ((state == State.Active || state == State.Funding)
                && block.timestamp > phases[currentMilestone].submitDeadline);
    }

    /// Includes protected claims that have not yet been materialized by a transaction.
    function refundableOf(address who) public view returns (uint256) {
        Agreement storage a = agreements[who];
        if (a.exited) return refundCredit[who];
        if (!a.funded || !_protected(a)) return 0;
        return a.total - committedOf(who);
    }

    /// Both values are zero when a voluntary withdrawal is unavailable.
    function withdrawalQuote(address who) external view returns (uint256 refund, uint256 fee) {
        Agreement storage a = agreements[who];
        if (state != State.Active || !a.funded || a.exited || _protected(a)) return (0, 0);
        uint256 remaining = a.total - committedOf(who);
        fee = Math.mulDiv(remaining, exitRateBps(currentMilestone), 10000);
        refund = remaining - fee;
    }

    function _exit(address who, uint256 rate) private {
        Agreement storage a = agreements[who];
        if (!a.funded || a.exited) revert NoRefund();
        uint256 committed = committedOf(who);
        uint256 remaining = a.total - committed;
        if (remaining == 0) revert NoRefund();
        a.exited = true;
        uint256 fee = Math.mulDiv(remaining, rate, 10000);
        totalPenalties += fee;
        refundCredit[who] = remaining - fee;
        rights.update(who, _units(a, committed), _units(a, a.paid));
        emit Exited(who, remaining - fee, fee);
    }

    /// Bind consent to the displayed phase. A protected exit always uses claimRefund.
    function withdraw(uint256 i) external nonReentrant {
        if (i != currentMilestone || state != State.Active || _protected(agreements[msg.sender])) {
            revert WrongState();
        }
        _exit(msg.sender, exitRateBps(i));
        _refund();
    }

    function claimRefund() external nonReentrant {
        Agreement storage a = agreements[msg.sender];
        if (!a.exited && _protected(a)) _exit(msg.sender, 0);
        _refund();
    }

    function _refund() private {
        uint256 amount = refundCredit[msg.sender];
        if (amount == 0) revert NoRefund();
        delete refundCredit[msg.sender];
        totalRefunded += amount;
        emit Refunded(msg.sender, amount);
        _pay(msg.sender, amount);
    }

    function claimFees() external nonReentrant {
        uint256 amount = totalPenalties - feesClaimed;
        if (amount == 0) revert NotPayable();
        feesClaimed = totalPenalties;
        emit FeesClaimed(amount);
        _pay(founder, amount);
    }

    function _pay(address to, uint256 amount) private {
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }
}
