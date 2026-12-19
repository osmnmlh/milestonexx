// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MilestoneEscrow} from "./MilestoneEscrow.sol";

/// @title ProjectFactory — discovery only. Each project gets its own MilestoneEscrow and
///        ProjectRights; the factory never touches funds or votes (no global hot storage).
contract ProjectFactory {
    address[] public projects;

    event ProjectCreated(
        uint256 indexed id, address indexed escrow, address indexed founder, address rights, string name
    );

    error FounderMustBeSender();

    function createProject(MilestoneEscrow.Config calldata c) external returns (address escrow) {
        if (c.founder != msg.sender) revert FounderMustBeSender();
        MilestoneEscrow e = new MilestoneEscrow(c);
        escrow = address(e);
        projects.push(escrow);
        emit ProjectCreated(projects.length - 1, escrow, msg.sender, address(e.rights()), c.name);
    }

    function projectCount() external view returns (uint256) {
        return projects.length;
    }

    function getProjects() external view returns (address[] memory) {
        return projects;
    }
}
