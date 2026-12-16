package com.compweb.support_portal.auth;

import com.compweb.support_portal.monitoring.PrivateNetworkOnly;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, JwtService jwtService,
                                                   UserDetailsService userDetailsService,
                                                   SecurityErrorHandler errorHandler) throws Exception {
        http
                // Every request carries its token, so there's no session and no cookie to protect with CSRF
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.POST, "/api/tickets", "/api/tickets/status", "/api/auth/login").permitAll()
                        .requestMatchers("/api/chat").permitAll()
                        .requestMatchers("/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs/**").permitAll()
                        // Docker and the proxy check these; they say only UP or DOWN
                        .requestMatchers(HttpMethod.GET, "/actuator/health", "/actuator/health/**").permitAll()
                        // Prometheus reads metrics from inside the Docker network; no one else may
                        .requestMatchers(HttpMethod.GET, "/actuator/prometheus").access(new PrivateNetworkOnly())
                        // Spring forwards here to render errors; without this a 404 would turn into a 401
                        .requestMatchers("/error").permitAll()
                        // Everyone signed in reaches their own account, even before replacing a temporary password
                        .requestMatchers("/api/admin/me", "/api/admin/me/**").authenticated()
                        .requestMatchers("/api/admin/users", "/api/admin/users/**").hasRole(AdminRole.ADMIN.name())
                        .requestMatchers("/api/admin/**").hasAnyRole(AdminRole.ADMIN.name(), AdminRole.AGENT.name())
                        .anyRequest().authenticated())
                .exceptionHandling(e -> e
                        .authenticationEntryPoint(errorHandler)
                        .accessDeniedHandler(errorHandler))
                .addFilterBefore(new JwtAuthenticationFilter(jwtService, userDetailsService),
                        UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    public UserDetailsService userDetailsService(AdminUserRepository users) {
        // Spring calls it a username; for us it's the email
        return email -> users.findByEmailIgnoreCase(email)
                .map(AdminPrincipal::of)
                .orElseThrow(() -> new UsernameNotFoundException(email));
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
