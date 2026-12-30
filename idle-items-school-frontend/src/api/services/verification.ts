import { get, post } from '../config/http';
import type { VerificationRecord, VerificationRequest, VerificationStatusInfo } from '@/types/api';

const verification = {
  getStatus: () => get<VerificationStatusInfo>('/verification/status'),
  submit: (data: VerificationRequest) => post<null>('/verification/submit', data),
  upload: (data: FormData) => post<{ url: string }>('/verification/upload', data),
  resubmit: (data: VerificationRequest) => post<VerificationRecord>('/verification/resubmit', data),
};

export default verification;
