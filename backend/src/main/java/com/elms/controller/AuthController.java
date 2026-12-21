
package com.elms.controller;

import com.elms.model.AppUser;
import com.elms.repository.AppUserRepository;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.*;

import java.security.SecureRandom;
import java.util.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthenticationManager manager;
    private final AppUserRepository users;
    private final PasswordEncoder encoder;
    private final SecurityContextRepository contexts;

    public AuthController(
            AuthenticationManager m,
            AppUserRepository u,
            PasswordEncoder e,
            SecurityContextRepository c) {

        manager = m;
        users = u;
        encoder = e;
        contexts = c;
    }

    // Return safe user details
    private Map<String, Object> view(AppUser u) {

        Map<String, Object> m = new LinkedHashMap<>();

        m.put("id", u.getId());
        m.put("name", u.getName());
        m.put("email", u.getEmail());
        m.put("role", u.getRole());
        m.put("teamName", u.getTeamName());
        m.put("mustChangePassword", u.isMustChangePassword());
        m.put("active", u.isActive());

        return m;
    }

    // LOGIN
    @PostMapping("/login")
    public Map<String, Object> login(
            @RequestBody Map<String, String> body,
            HttpServletRequest req,
            HttpServletResponse res) {

        String email = body.getOrDefault("email", "").trim();
        String password = body.getOrDefault("password", "");
        String selected = body.getOrDefault("role", "");

        Authentication auth = manager.authenticate(
                new UsernamePasswordAuthenticationToken(email, password));

        AppUser u = users.findByEmailIgnoreCase(email).orElseThrow();

        String wanted = switch (
                selected.toUpperCase().replace(' ', '_')) {

            case "HR_ADMIN", "HR" -> "HR_ADMIN";
            case "MANAGER" -> "MANAGER";
            case "EMPLOYEE" -> "EMPLOYEE";
            default -> "";
        };

        if (!u.getRole().equals(wanted)) {
            throw new BadCredentialsException(
                    "This account is not registered for the selected portal.");
        }

        SecurityContext context =
                SecurityContextHolder.createEmptyContext();

        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);

        contexts.saveContext(context, req, res);

        return view(u);
    }

    // CURRENT USER
    @GetMapping("/me")
    public ResponseEntity<?> me(Authentication auth) {

        if (auth == null) {
            return ResponseEntity.status(401)
                    .body(Map.of("message", "Not logged in"));
        }

        return users.findByEmailIgnoreCase(auth.getName())
                .<ResponseEntity<?>>map(u ->
                        ResponseEntity.ok(view(u)))
                .orElseGet(() ->
                        ResponseEntity.status(401)
                                .body(Map.of("message", "Account not found")));
    }

    // LOGOUT
    @PostMapping("/logout")
    public Map<String, String> logout(HttpServletRequest req) {

        SecurityContextHolder.clearContext();

        if (req.getSession(false) != null) {
            req.getSession(false).invalidate();
        }

        return Map.of("message", "Logged out");
    }

    // CHANGE PASSWORD
    @PostMapping("/change-password")
    public Map<String, String> changePassword(
            Authentication auth,
            @RequestBody Map<String, String> body) {

        String old = body.getOrDefault("currentPassword", "");
        String next = body.getOrDefault("newPassword", "");

        AppUser u = users.findByEmailIgnoreCase(auth.getName())
                .orElseThrow();

        if (!encoder.matches(old, u.getPassword())) {
            throw new BadCredentialsException(
                    "Current password is incorrect.");
        }

        if (next.length() < 8) {
            throw new IllegalArgumentException(
                    "New password must contain at least 8 characters.");
        }

        u.setPassword(encoder.encode(next));
        u.setMustChangePassword(false);

        users.save(u);

        return Map.of(
                "message",
                "Password updated successfully. Please sign in again.");
    }

    // CREATE EMPLOYEE / MANAGER ACCOUNT
    @PostMapping("/employees")
    public Map<String, Object> createEmployee(
            Authentication auth,
            @RequestBody Map<String, String> body) {

        AppUser creator = users.findByEmailIgnoreCase(auth.getName())
                .orElseThrow();

        if (!"HR_ADMIN".equals(creator.getRole())) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "HR Admin only");
        }

        String name = body.getOrDefault("name", "").trim();
        String email = body.getOrDefault("email", "")
                .trim().toLowerCase();

        String role = body.getOrDefault("role", "EMPLOYEE")
                .toUpperCase().replace(' ', '_');

        String team = body.getOrDefault("teamName", "").trim();

        if (name.isBlank() || email.isBlank() || !email.contains("@")) {
            throw new IllegalArgumentException(
                    "Enter a valid employee name and email.");
        }

        if (!List.of("EMPLOYEE", "MANAGER", "HR_ADMIN").contains(role)) {
            throw new IllegalArgumentException("Select a valid role.");
        }

        if (users.existsByEmailIgnoreCase(email)) {
            throw new IllegalArgumentException(
                    "An account with this email already exists.");
        }

        String temp = randomPassword();

        AppUser u = new AppUser();

        u.setName(name);
        u.setEmail(email);
        u.setPassword(encoder.encode(temp));
        u.setRole(role);
        u.setTeamName(team);
        u.setMustChangePassword(true);

        users.save(u);

        Map<String, Object> result = view(u);
        result.put("temporaryPassword", temp);

        return result;
    }

    // VIEW ALL EMPLOYEES
    @GetMapping("/employees")
    public List<Map<String, Object>> employees(Authentication auth) {

        AppUser requester = users.findByEmailIgnoreCase(auth.getName())
                .orElseThrow();

        if (!"HR_ADMIN".equals(requester.getRole())) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "HR Admin only");
        }

        return users.findAll().stream()
                .map(this::view)
                .toList();
    }

    // EDIT EMPLOYEE DETAILS
    @PutMapping("/employees/{id}")
    public Map<String, Object> updateEmployee(
            Authentication auth,
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {

        AppUser requester = users.findByEmailIgnoreCase(auth.getName())
                .orElseThrow();

        if (!"HR_ADMIN".equals(requester.getRole())) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "HR Admin only");
        }

        AppUser target = users.findById(id).orElseThrow();

        String name = body.getOrDefault("name", target.getName()).trim();

        String email = body.getOrDefault("email", target.getEmail())
                .trim().toLowerCase();

        String team = body.getOrDefault(
                "teamName",
                target.getTeamName() == null ? "" : target.getTeamName()
        ).trim();

        if (name.isBlank() || email.isBlank() || !email.contains("@")) {
            throw new IllegalArgumentException(
                    "Enter a valid name and email.");
        }

        if (!target.getEmail().equalsIgnoreCase(email)
                && users.existsByEmailIgnoreCase(email)) {

            throw new IllegalArgumentException(
                    "Email already exists.");
        }

        target.setName(name);
        target.setEmail(email);
        target.setTeamName(team);

        users.save(target);

        return view(target);
    }

    // ACTIVATE / DEACTIVATE ACCOUNT
    @PatchMapping("/employees/{id}/active")
    public Map<String, Object> active(
            Authentication auth,
            @PathVariable Long id,
            @RequestBody Map<String, Boolean> body) {

        AppUser requester = users.findByEmailIgnoreCase(auth.getName())
                .orElseThrow();

        if (!"HR_ADMIN".equals(requester.getRole())) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "HR Admin only");
        }

        AppUser target = users.findById(id).orElseThrow();

        if (target.getId().equals(requester.getId())) {
            throw new IllegalArgumentException(
                    "You cannot deactivate your own account.");
        }

        target.setActive(Boolean.TRUE.equals(body.get("active")));

        users.save(target);

        return view(target);
    }

    // GENERATE TEMPORARY PASSWORD
    private String randomPassword() {

        String chars =
                "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#$";

        SecureRandom r = new SecureRandom();
        StringBuilder b = new StringBuilder();

        for (int i = 0; i < 12; i++) {
            b.append(chars.charAt(r.nextInt(chars.length())));
        }

        return b.toString();
    }
}
