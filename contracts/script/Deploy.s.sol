// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {ProjectFactory} from "../src/ProjectFactory.sol";
import {MilestoneEscrow as E} from "../src/MilestoneEscrow.sol";

/// Configuration is explicit on testnet. Local defaults are rehearsal fixtures only.
contract Deploy is Script {
    function run() external {
        bool local = block.chainid == 31337;
        require(local || block.chainid == 10143, "testnet only");
        address founder = local ? msg.sender : vm.envAddress("DEMO_FOUNDER");
        require(founder == msg.sender, "select founder signer");
        address reporter = vm.envOr("REPORTER_ADDRESS", address(0));
        string memory nameA = local ? "Local A" : vm.envString("DEMO_NAME_A");
        string memory nameB = local ? "Local B" : vm.envString("DEMO_NAME_B");
        require(bytes(nameA).length != 0 && bytes(nameB).length != 0, "missing demo names");
        uint256 duration = vm.envOr("FUNDING_HOURS", uint256(2)) * 1 hours;
        require(duration != 0 && block.timestamp + duration + 5 hours <= type(uint64).max, "bad deadline");
        uint64 end = uint64(block.timestamp + duration);
        E.PhaseConfig[] memory phases = new E.PhaseConfig[](3);
        phases[0] = E.PhaseConfig(0.02 ether, 0.012 ether, end + 1 hours);
        phases[1] = E.PhaseConfig(0.04 ether, 0.024 ether, end + 3 hours);
        phases[2] = E.PhaseConfig(0.04 ether, 0.024 ether, end + 5 hours);
        E.Config memory c = E.Config({
            name: nameA,
            founder: founder,
            reporter: reporter,
            fundingDeadline: end,
            reviewWindow: 120,
            phases: phases
        });
        vm.startBroadcast();
        ProjectFactory factory = new ProjectFactory();
        address a = factory.createProject(c);
        c.name = nameB;
        address b = factory.createProject(c);
        vm.stopBroadcast();
        console2.log("NEXT_PUBLIC_FACTORY=", address(factory));
        console2.log("NEXT_PUBLIC_DEMO_A=", a);
        console2.log("NEXT_PUBLIC_DEMO_B=", b);
    }
}
