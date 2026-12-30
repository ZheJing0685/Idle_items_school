import type { FormItemRule } from 'element-plus';

function checkField<T>(isValid: (value: T) => boolean, message: string, trigger = 'blur'): FormItemRule {
  return {
    trigger,
    validator: (_rule, value, callback) => {
      if (isValid(value)) callback();
      else callback(new Error(message));
    },
  };
}

export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const validatePhone = (phone: string): boolean => {
  const phoneRegex = /^1[3-9]\d{9}$/;
  return phoneRegex.test(phone);
};

export const validatePassword = (password: string): boolean => {
  if (!password) return false;
  if (password.length < 8 || password.length > 32) return false;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  return hasUpper && hasLower && hasNumber && hasSpecial;
};

export const validateUsername = (username: string): boolean => {
  if (!username) return false;
  return username.length >= 3 && username.length <= 20;
};

export const validateNickname = (nickname: string): boolean => {
  if (!nickname) return false;
  return nickname.length >= 2 && nickname.length <= 20;
};

export const validatePrice = (price: unknown): boolean => {
  if (price === null || price === undefined) return false;
  const priceNum = parseFloat(price as string);
  return !isNaN(priceNum) && priceNum > 0 && priceNum <= 999999;
};

export const validateTitle = (title: string): boolean => {
  if (!title) return false;
  return title.length >= 3 && title.length <= 50;
};

export const validateDescription = (description: string): boolean => {
  if (!description) return false;
  return description.length >= 10 && description.length <= 1000;
};

export const validateImage = (file: File | null): boolean => {
  if (!file) return false;
  const maxSize = 5 * 1024 * 1024;
  if (file.size > maxSize) return false;
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  return allowedTypes.includes(file.type);
};

export const validateArray = (array: unknown, minLength: number = 0, maxLength: number = Infinity): boolean => {
  if (!Array.isArray(array)) return false;
  return array.length >= minLength && array.length <= maxLength;
};

export const validateRequired = (value: unknown): boolean => {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.length > 0;
  return true;
};

export const validateMinLength = (value: unknown, min: number): boolean => {
  if (!value) return false;
  if (typeof value === 'string') return value.length >= min;
  if (Array.isArray(value)) return value.length >= min;
  return false;
};

export const validateMaxLength = (value: unknown, max: number): boolean => {
  if (!value) return true;
  if (typeof value === 'string') return value.length <= max;
  if (Array.isArray(value)) return value.length <= max;
  return true;
};

export const formRules: Record<string, FormItemRule[]> = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { min: 3, max: 20, message: '用户名长度3-20个字符', trigger: 'blur' },
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 8, max: 32, message: '密码长度8-32个字符', trigger: 'blur' },
    checkField(validatePassword, '密码必须包含大小写字母、数字和特殊字符'),
  ],
  email: [
    { required: true, message: '请输入邮箱', trigger: 'blur' },
    checkField(validateEmail, '邮箱格式不正确'),
  ],
  phone: [
    { required: true, message: '请输入手机号', trigger: 'blur' },
    checkField(validatePhone, '手机号格式不正确'),
  ],
  nickname: [
    { required: true, message: '请输入昵称', trigger: 'blur' },
    { min: 2, max: 20, message: '昵称长度2-20个字符', trigger: 'blur' },
  ],
};

export const itemRules: Record<string, FormItemRule[]> = {
  title: [
    { required: true, message: '请输入标题', trigger: 'blur' },
    { min: 3, max: 50, message: '标题长度3-50个字符', trigger: 'blur' },
  ],
  price: [
    { required: true, message: '请输入价格', trigger: 'blur' },
    checkField(validatePrice, '价格必须大于0且不超过999999'),
  ],
  description: [
    { required: true, message: '请输入描述', trigger: 'blur' },
    { min: 10, max: 1000, message: '描述长度10-1000个字符', trigger: 'blur' },
  ],
  categoryId: [{ required: true, message: '请选择分类', trigger: 'change' }],
  images: [
    checkField((images: string[]) => !!images && images.length > 0, '请至少上传一张图片', 'change'),
  ],
};

export default {
  validateEmail,
  validatePhone,
  validatePassword,
  validateUsername,
  validateNickname,
  validatePrice,
  validateTitle,
  validateDescription,
  validateImage,
  validateArray,
  validateRequired,
  validateMinLength,
  validateMaxLength,
  formRules,
  itemRules,
};
