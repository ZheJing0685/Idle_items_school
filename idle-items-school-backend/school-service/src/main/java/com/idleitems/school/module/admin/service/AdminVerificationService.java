package com.idleitems.school.module.admin.service;

import com.idleitems.school.common.BusinessException;
import com.idleitems.school.common.ErrorCode;
import com.idleitems.school.module.notification.entity.Notification;
import com.idleitems.school.module.notification.service.NotificationService;
import com.idleitems.school.module.user.dto.VerificationRecordDTO;
import com.idleitems.school.module.user.entity.User;
import com.idleitems.school.module.user.entity.VerificationRecord;
import com.idleitems.school.module.user.repository.UserRepository;
import com.idleitems.school.module.user.repository.VerificationRecordRepository;
import com.idleitems.school.module.user.service.VerificationService;
import com.idleitems.school.util.IdCardValidator;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class AdminVerificationService {

    private static final int MAX_BATCH_SIZE = 50;

    private final VerificationRecordRepository verificationRecordRepository;
    private final UserRepository userRepository;
    private final AdminLogService adminLogService;
    private final VerificationService verificationService;
    private final NotificationService notificationService;

    public Page<VerificationRecordDTO> getVerifications(int page, int size, VerificationRecord.Status status) {
        Pageable pageable = PageRequest.of(page - 1, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<VerificationRecord> records = status == null
                ? verificationRecordRepository.findAll(pageable)
                : verificationRecordRepository.findByStatus(status, pageable);
        return records.map(record -> {
            VerificationRecordDTO dto = toDto(record);
            userRepository.findById(record.getUserId()).ifPresent(user -> dto.setUsername(user.getUsername()));
            return dto;
        });
    }

    public Map<String, Object> getVerificationStats() {
        Map<String, Object> stats = new HashMap<>();
        stats.put("total", verificationRecordRepository.count());
        stats.put("pending", verificationRecordRepository.countByStatus(VerificationRecord.Status.PENDING));
        stats.put("approved", verificationRecordRepository.countByStatus(VerificationRecord.Status.APPROVED));
        stats.put("rejected", verificationRecordRepository.countByStatus(VerificationRecord.Status.REJECTED));
        stats.put("newThisWeek", verificationRecordRepository.countByCreatedAtAfter(LocalDateTime.now().minusWeeks(1)));
        return stats;
    }

    @Transactional
    public VerificationRecordDTO approve(Long adminId, Long id, HttpServletRequest request) {
        VerificationRecord record = findRecord(id);
        if (record.getStatus() == VerificationRecord.Status.APPROVED) {
            throw new BusinessException(ErrorCode.OPERATION_NOT_ALLOWED, "该认证记录已通过审批");
        }
        record.setStatus(VerificationRecord.Status.APPROVED);
        record.setReviewerId(adminId);
        record.setReviewedAt(LocalDateTime.now());
        VerificationRecord saved = verificationRecordRepository.save(record);

        User user = userRepository.findById(record.getUserId())
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        user.setVerified(true);
        userRepository.save(user);

        sendNotification(record.getUserId(), "实名认证已通过", "您的实名认证已通过审核", id, "发送认证通过通知失败");
        Map<String, Object> details = auditDetails(record);
        adminLogService.logOperation(adminId, "通过实名认证", "VERIFICATION", id, details, request);
        return VerificationRecordDTO.fromEntity(saved);
    }

    @Transactional
    public VerificationRecordDTO reject(Long adminId, Long id, String reason, HttpServletRequest request) {
        VerificationRecord record = findRecord(id);
        record.setStatus(VerificationRecord.Status.REJECTED);
        record.setRejectReason(reason);
        record.setReviewerId(adminId);
        record.setReviewedAt(LocalDateTime.now());
        VerificationRecord saved = verificationRecordRepository.save(record);

        userRepository.findById(record.getUserId()).ifPresent(user -> {
            if (Boolean.TRUE.equals(user.getVerified())) {
                user.setVerified(false);
                userRepository.save(user);
            }
        });

        sendNotification(record.getUserId(), "实名认证未通过", "您的实名认证未通过审核，原因：" + reason, id, "发送认证拒绝通知失败");
        Map<String, Object> details = auditDetails(record);
        details.put("reason", reason);
        adminLogService.logOperation(adminId, "拒绝实名认证", "VERIFICATION", id, details, request);
        return VerificationRecordDTO.fromEntity(saved);
    }

    @Transactional
    public void batchApprove(Long adminId, List<Long> verificationIds, HttpServletRequest request) {
        validateBatch(verificationIds);
        List<VerificationRecord> records = verificationRecordRepository.findAllById(verificationIds);
        Set<Long> userIdsToApprove = records.stream()
                .filter(record -> record.getStatus() != VerificationRecord.Status.APPROVED)
                .peek(record -> {
                    record.setStatus(VerificationRecord.Status.APPROVED);
                    record.setReviewerId(adminId);
                    record.setReviewedAt(LocalDateTime.now());
                })
                .map(VerificationRecord::getUserId)
                .collect(Collectors.toSet());

        if (!userIdsToApprove.isEmpty()) {
            List<User> users = userRepository.findAllById(userIdsToApprove);
            users.forEach(user -> user.setVerified(true));
            userRepository.saveAll(users);
        }
        verificationRecordRepository.saveAll(records);
        for (VerificationRecord record : records) {
            sendNotification(record.getUserId(), "实名认证已通过", "您的实名认证已通过审核", record.getId(), "发送批量认证通过通知失败");
            adminLogService.logOperation(adminId, "批量通过实名认证", "VERIFICATION",
                    record.getId(), auditDetails(record), request);
        }
    }

    @Transactional
    public void batchReject(Long adminId, List<Long> verificationIds, String reason, HttpServletRequest request) {
        validateBatch(verificationIds);
        if (reason == null || reason.isBlank()) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "请填写拒绝原因");
        }
        List<VerificationRecord> records = verificationRecordRepository.findAllById(verificationIds);
        for (VerificationRecord record : records) {
            record.setStatus(VerificationRecord.Status.REJECTED);
            record.setRejectReason(reason);
            record.setReviewerId(adminId);
            record.setReviewedAt(LocalDateTime.now());
            userRepository.findById(record.getUserId()).ifPresent(user -> {
                if (Boolean.TRUE.equals(user.getVerified())) {
                    user.setVerified(false);
                    userRepository.save(user);
                }
            });
        }
        verificationRecordRepository.saveAll(records);
        for (VerificationRecord record : records) {
            sendNotification(record.getUserId(), "实名认证未通过", "您的实名认证未通过审核，原因：" + reason, record.getId(), "发送批量认证拒绝通知失败");
            Map<String, Object> details = auditDetails(record);
            details.put("reason", reason);
            adminLogService.logOperation(adminId, "批量拒绝实名认证", "VERIFICATION",
                    record.getId(), details, request);
        }
    }

    private VerificationRecord findRecord(Long id) {
        return verificationRecordRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "认证记录不存在"));
    }

    private void validateBatch(List<Long> verificationIds) {
        if (verificationIds == null || verificationIds.isEmpty()) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "请选择要审核的记录");
        }
        if (verificationIds.size() > MAX_BATCH_SIZE) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "单次批量操作最多" + MAX_BATCH_SIZE + "条");
        }
    }

    private VerificationRecordDTO toDto(VerificationRecord record) {
        VerificationRecordDTO dto = VerificationRecordDTO.fromEntity(record);
        if (record.getIdCard() != null && !record.getIdCard().isEmpty()) {
            String decrypted = verificationService.decryptIdCard(record.getIdCard());
            dto.setIdCard(IdCardValidator.mask(decrypted != null ? decrypted : record.getIdCard()));
        }
        return dto;
    }

    private Map<String, Object> auditDetails(VerificationRecord record) {
        Map<String, Object> details = new HashMap<>();
        details.put("recordId", record.getId());
        details.put("userId", record.getUserId());
        details.put("realName", record.getRealName());
        return details;
    }

    private void sendNotification(Long userId, String title, String content, Long recordId,
                                  String failureMessage) {
        try {
            notificationService.createNotification(userId, Notification.NotificationType.SYSTEM.getCode(),
                    title, content, recordId, "VERIFICATION");
        } catch (Exception e) {
            log.warn("{}: recordId={}", failureMessage, recordId, e);
        }
    }
}
