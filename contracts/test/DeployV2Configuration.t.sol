// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
import "forge-std/Test.sol";
import "../script/DeployCentralBankV2.s.sol";

contract DeployV2ConfigurationTest is Test {
    function test_KeyedDeployRejectsSameEmergencyAndGovernanceAuthority() public {
        uint256 key = 1234;
        address deployer = vm.addr(key);
        vm.setEnv("DEPLOYER_PRIVATE_KEY", vm.toString(key));
        vm.setEnv("GOVERNANCE_ADDRESS", vm.toString(deployer));
        vm.setEnv("EMERGENCY_AUTHORITY_ADDRESS", vm.toString(deployer));
        vm.setEnv("ENABLE_EMERGENCY", "true");
        DeployCentralBankV2 script = new DeployCentralBankV2();
        vm.expectRevert("emergency authority must differ from governance");
        script.run();
    }

    function test_CoreModuleCannotBeDisabledBeforeBroadcast() public {
        vm.setEnv("ENABLE_SANCTIONS", "false");
        DeployCentralBankV2 script = new DeployCentralBankV2();
        vm.expectRevert("core modules cannot be disabled");
        script.run();
        assertEq(address(script.ledger()), address(0));
        vm.setEnv("ENABLE_SANCTIONS", "true");
    }
}
