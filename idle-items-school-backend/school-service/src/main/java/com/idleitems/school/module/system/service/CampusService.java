package com.idleitems.school.module.system.service;

import java.util.LinkedHashSet;
import java.util.Objects;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.idleitems.school.common.BusinessException;
import com.idleitems.school.common.ErrorCode;
import com.idleitems.school.module.system.entity.SystemConfig;
import com.idleitems.school.module.system.repository.SystemConfigRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@Slf4j
@RequiredArgsConstructor
public class CampusService {
    public static final String SETTINGS = "campus.settings";
    public static final String ANNOUNCEMENTS = "campus.announcements";
    private final SystemConfigRepository repository;
    private final ObjectMapper mapper;
    private final RedisTemplate<String, Object> redisTemplate;

    // Explicit public fields keep drafts, moderator keywords and unrelated system settings private.
    public record Notice(String id, String title, String content, String place, long updated) {}
    public record PublicSite(String name, boolean enabled, String banner, String rules, List<Notice> notices) {}

    @Transactional(readOnly = true)
    public PublicSite publicSite() {
        JsonNode settings = read(SETTINGS);
        boolean enabled = settings.path("enabled").asBoolean(true);
        List<Notice> notices = new ArrayList<>();
        for (JsonNode row : read(ANNOUNCEMENTS)) {
            String place = row.path("place").asText();
            if (!"已上线".equals(row.path("status").asText())) continue;
            if (!("站内通知".equals(place) || (enabled && "首页横幅".equals(place)))) continue;
            notices.add(new Notice(row.path("id").asText(), row.path("title").asText(),
                    row.path("content").asText(), place, row.path("updated").asLong()));
        }
        notices.sort(Comparator.comparingLong(Notice::updated).reversed());
        return new PublicSite(settings.path("name").asText("闲物校园"), enabled,
                settings.path("banner").asText("让闲置流动，让校园更绿"),
                settings.path("rules").asText("请在校内公共场所见面，验货后再确认收货。"), notices);
    }

    private JsonNode read(String key) {
        String value = repository.findByConfigKey(key).map(SystemConfig::getConfigValue).orElse(null);
        if (value != null) {
            try {
                JsonNode root = mapper.readTree(value);
                if (root != null && (SETTINGS.equals(key) ? root.isObject() : root.isArray())) return root;
            } catch (JsonProcessingException ex) {
                log.warn("无法读取校园展示配置 {}", key);
            }
        }
        return mapper.createObjectNode();
    }

    @Transactional
    public SystemConfig save(String key, String value, String expected) {
        if ((!SETTINGS.equals(key) && !ANNOUNCEMENTS.equals(key)) || value == null) throw invalid();
        validate(key, value);
        SystemConfig config = repository.findLockedByConfigKey(key).orElseGet(SystemConfig::new);
        if (!Objects.equals(expected, config.getConfigValue())) {
            throw new BusinessException(ErrorCode.CONFLICT, "配置已更新，请刷新后重新编辑");
        }
        config.setConfigKey(key);
        config.setConfigValue(value);
        SystemConfig saved = repository.saveAndFlush(config);
        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        try {
                            redisTemplate.delete(List.of("config:all", "config:" + key, "config:group:" + saved.getGroupName()));
                        } catch (DataAccessException ex) {
                            log.warn("校园配置已保存，清理汇总缓存失败", ex);
                        }
                    }
                });
        return saved;
    }

    public void validate(String key, String value) {
        if (!SETTINGS.equals(key) && !ANNOUNCEMENTS.equals(key)) return;
        try {
            JsonNode root = mapper.readTree(value);
            if (root == null) throw invalid();
            if (SETTINGS.equals(key)) {
                if (!text(root.get("name"), 24) || !root.path("enabled").isBoolean()
                        || !root.path("banner").isTextual() || root.path("banner").asText().length() > 32
                        || (root.path("enabled").asBoolean() && !text(root.get("banner"), 32))
                        || !text(root.get("rules"), 500) || !root.path("words").isArray()) throw invalid();
                for (JsonNode word : root.path("words")) {
                    if (!text(word, 200)) throw invalid();
                }
                return;
            }
            if (!root.isArray()) throw invalid();
            Set<String> seen = new HashSet<>();
            for (JsonNode row : root) {
                if (!text(row.get("id"), 128) || !seen.add(row.path("id").asText())
                        || !text(row.get("title"), 60) || !text(row.get("content"), 500)
                        || !Set.of("首页横幅", "站内通知").contains(row.path("place").asText())
                        || !Set.of("草稿", "已上线", "已下线").contains(row.path("status").asText())
                        || !row.path("updated").canConvertToLong()) throw invalid();
            }
        } catch (JsonProcessingException ex) {
            throw invalid();
        }
    }

    private static BusinessException invalid() {
        return new BusinessException(ErrorCode.BAD_REQUEST, "请检查站点配置、敏感词或公告的内容和长度");
    }

    private static boolean text(JsonNode value, int limit) {
        return value != null && value.isTextual() && !value.asText().isBlank() && value.asText().length() <= limit;
    }

    public List<String> reviewWords() {
        Set<String> terms = new LinkedHashSet<>();
        for (JsonNode node : read(SETTINGS).path("words")) {
            if (text(node, 200)) terms.add(node.asText().strip());
        }
        return List.copyOf(terms);
    }

    public static List<String> matches(List<String> words, String title, String description) {
        if (words.isEmpty()) return List.of();
        String heading = normalized(title);
        String body = normalized(description);
        return words.stream().filter(term -> heading.contains(normalized(term)) || body.contains(normalized(term))).toList();
    }

    private static String normalized(String text) {
        return text == null ? "" : Normalizer.normalize(text, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT);
    }
}
