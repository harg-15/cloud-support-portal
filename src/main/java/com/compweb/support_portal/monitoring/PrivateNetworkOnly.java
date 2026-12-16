package com.compweb.support_portal.monitoring;

import java.util.List;
import java.util.function.Supplier;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.authorization.AuthorizationManager;
import org.springframework.security.authorization.AuthorizationResult;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.access.intercept.RequestAuthorizationContext;
import org.springframework.security.web.util.matcher.IpAddressMatcher;

/**
 * Lets a request through only from this machine or a private network, such as Prometheus on the
 * Docker network. The metrics endpoint isn't routed by nginx at all; this is the second lock in
 * case that ever changes. Behind nginx, Tomcat has already replaced the address with the real
 * client's, so an internet visitor is refused even through the proxy.
 */
public final class PrivateNetworkOnly implements AuthorizationManager<RequestAuthorizationContext> {

    private static final List<IpAddressMatcher> PRIVATE = List.of(
            new IpAddressMatcher("127.0.0.0/8"),
            new IpAddressMatcher("10.0.0.0/8"),
            new IpAddressMatcher("172.16.0.0/12"),
            new IpAddressMatcher("192.168.0.0/16"),
            new IpAddressMatcher("::1/128"),
            new IpAddressMatcher("fc00::/7"));

    @Override
    public AuthorizationResult authorize(Supplier<? extends Authentication> authentication,
                                         RequestAuthorizationContext context) {
        return new AuthorizationDecision(isPrivate(context.getRequest().getRemoteAddr()));
    }

    static boolean isPrivate(String address) {
        return PRIVATE.stream().anyMatch(range -> range.matches(address));
    }
}
