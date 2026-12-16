package com.compweb.support_portal.monitoring;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class PrivateNetworkOnlyTest {

    @ParameterizedTest
    @ValueSource(strings = {"127.0.0.1", "10.0.3.7", "172.18.0.5", "192.168.1.20", "::1", "fd12:3456::1"})
    void letsThisMachineAndPrivateNetworksIn(String address) {
        assertThat(PrivateNetworkOnly.isPrivate(address)).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {"203.0.113.7", "8.8.8.8", "172.32.0.1", "2001:db8::1"})
    void keepsTheInternetOut(String address) {
        assertThat(PrivateNetworkOnly.isPrivate(address)).isFalse();
    }
}
