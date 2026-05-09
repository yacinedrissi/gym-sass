package com.gymsaas.user;

import com.gymsaas.common.exception.AppException;
import com.gymsaas.security.AuthPrincipal;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.Set;
import java.util.UUID;

/**
 * Reads and updates the current user's UI preferences (theme, accent, language).
 *
 * <p>Stored on the {@link User} row so they follow the user across devices.
 * The frontend also caches them in localStorage for instant first-paint —
 * the server is the source of truth on subsequent loads, localStorage just
 * prevents a flash of the default theme between login and prefs fetch.
 *
 * <p>Theme/accent/lang are validated against an allowlist server-side so a
 * malicious client can't store garbage that would break the CSS class system.
 */
@RestController
@RequestMapping("/api/v1/me/preferences")
@RequiredArgsConstructor
@Tag(name = "User preferences")
public class UserPreferencesController {

    private final UserRepository userRepo;

    private static final Set<String> ALLOWED_THEMES =
            Set.of("light", "dark", "midnight");
    private static final Set<String> ALLOWED_ACCENTS =
            Set.of("red", "blue", "green", "sunset", "ocean", "forest", "rose");
    private static final Set<String> ALLOWED_LANGS =
            Set.of("en", "fr", "ar");

    public record PreferencesResponse(String theme, String accent, String lang) {}

    public record UpdatePreferencesRequest(String theme, String accent, String lang) {}

    @GetMapping
    public PreferencesResponse get(@AuthenticationPrincipal AuthPrincipal me) {
        User u = userRepo.findById(me.userId())
                .orElseThrow(() -> AppException.notFound("User"));
        return new PreferencesResponse(
                u.getPreferredTheme(), u.getPreferredAccent(), u.getPreferredLang());
    }

    @PutMapping
    @Transactional
    public PreferencesResponse update(@AuthenticationPrincipal AuthPrincipal me,
                                      @RequestBody UpdatePreferencesRequest req) {
        User u = userRepo.findById(me.userId())
                .orElseThrow(() -> AppException.notFound("User"));

        if (req.theme() != null) {
            if (!ALLOWED_THEMES.contains(req.theme())) {
                throw AppException.badRequest("Unknown theme: " + req.theme());
            }
            u.setPreferredTheme(req.theme());
        }
        if (req.accent() != null) {
            if (!ALLOWED_ACCENTS.contains(req.accent())) {
                throw AppException.badRequest("Unknown accent: " + req.accent());
            }
            u.setPreferredAccent(req.accent());
        }
        if (req.lang() != null) {
            if (!ALLOWED_LANGS.contains(req.lang())) {
                throw AppException.badRequest("Unknown lang: " + req.lang());
            }
            u.setPreferredLang(req.lang());
        }
        return new PreferencesResponse(
                u.getPreferredTheme(), u.getPreferredAccent(), u.getPreferredLang());
    }
}
