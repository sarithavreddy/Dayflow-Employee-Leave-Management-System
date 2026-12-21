package com.elms.controller;
import org.springframework.http.*;import org.springframework.security.authentication.BadCredentialsException;import org.springframework.security.access.AccessDeniedException;import org.springframework.web.bind.annotation.*;import java.util.Map;
@RestControllerAdvice public class ApiExceptionHandler {
 @ExceptionHandler(BadCredentialsException.class) ResponseEntity<?> badCredentials(Exception e){return ResponseEntity.status(401).body(Map.of("message",e.getMessage()==null?"Invalid credentials":e.getMessage()));}
 @ExceptionHandler(AccessDeniedException.class) ResponseEntity<?> denied(Exception e){return ResponseEntity.status(403).body(Map.of("message",e.getMessage()==null?"Access denied":e.getMessage()));}
 @ExceptionHandler(IllegalArgumentException.class) ResponseEntity<?> invalid(Exception e){return ResponseEntity.badRequest().body(Map.of("message",e.getMessage()));}
}
