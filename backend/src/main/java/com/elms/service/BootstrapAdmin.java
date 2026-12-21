
package com.elms.service;

import com.elms.model.AppUser;
import com.elms.repository.AppUserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class BootstrapAdmin {

    @Bean
    CommandLineRunner createInitialAdmin(
            AppUserRepository repo,
            PasswordEncoder encoder) {

        return args -> {

            boolean adminExists = repo.findAll()
                    .stream()
                    .anyMatch(u -> "HR_ADMIN".equals(u.getRole()));

            if (!adminExists) {

                String email = System.getenv()
                        .getOrDefault("DAYFLOW_ADMIN_EMAIL", "admin@dayflow.local");

                String password = System.getenv("DAYFLOW_ADMIN_PASSWORD");

                if (password == null || password.isBlank()) {
                    throw new IllegalStateException(
                            "Set DAYFLOW_ADMIN_PASSWORD before creating the initial HR Admin."
                    );
                }

                AppUser a = new AppUser();
                a.setName("HR Administrator");
                a.setEmail(email);
                a.setPassword(encoder.encode(password));
                a.setRole("HR_ADMIN");
                a.setTeamName("Administration");
                a.setMustChangePassword(true);

                repo.save(a);

                System.out.println("INITIAL HR ADMIN ACCOUNT CREATED");
            }
        };
    }
}
