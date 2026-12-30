// @ts-nocheck
import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { mount } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';

// Mock router
const mockPush = vi.fn();
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

// Mock Element Plus
vi.mock('element-plus', () => ({
  ElMessage: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

// Mock store
const mockRegister = vi.fn();
const mockLogin = vi.fn();
vi.mock('@/store', () => ({
  userStore: () => ({
    register: mockRegister,
    login: mockLogin,
    user: null,
  }),
}));

// Mock validator
vi.mock('@/utils/validator', () => ({
  formRules: {},
  validatePassword: vi.fn(),
}));

let Register: any;
beforeAll(async () => {
  const mod = await import('@/modules/auth/pages/Register.vue');
  Register = mod.default;
});

beforeEach(() => {
  setActivePinia(createPinia());
  vi.clearAllMocks();
  mockRegister.mockResolvedValue({ code: 200 });
  mockLogin.mockResolvedValue({ code: 200 });
});

const mountRegister = () => {
  return mount(Register, {
    global: {
      stubs: {
        'router-link': { template: '<a><slot /></a>' },
        'el-form': {
          template: '<form><slot /></form>',
          props: ['model', 'rules'],
          methods: { validate: vi.fn().mockResolvedValue(true) },
        },
        'el-form-item': { template: '<div>{{ label }}<slot /></div>', props: ['prop', 'label'] },
        'el-input': { template: '<input />', props: ['modelValue', 'placeholder'] },
        'el-button': { template: '<button><slot /></button>', props: ['type', 'loading', 'disabled'] },
        'el-checkbox': { template: '<label><input type="checkbox" /><slot /></label>', props: ['modelValue'] },
      },
    },
  });
};

describe('Register Component', () => {
  describe('组件渲染', () => {
    it('应该渲染注册页面', () => {
      const wrapper = mountRegister();
      expect(wrapper.find('.register-page').exists()).toBe(true);
    });

    it('应该渲染页面标题', () => {
      const wrapper = mountRegister();
      expect(wrapper.text()).toContain('创建账号');
    });

    it('应该渲染副标题', () => {
      const wrapper = mountRegister();
      expect(wrapper.text()).toContain('同学之间，买卖闲置。');
    });

    it('应该渲染品牌名称', () => {
      const wrapper = mountRegister();
      expect(wrapper.text()).toContain('闲物校园');
    });

    it('应该显示密码规则和协议入口', () => {
      const wrapper = mountRegister();
      expect(wrapper.text()).toContain('8–32 位，包含大小写字母、数字和特殊字符。');
      expect(wrapper.findAll('.terms-link')).toHaveLength(2);
    });
  });

  describe('表单字段', () => {
    it('应该包含用户名字段', () => {
      const wrapper = mountRegister();
      expect(wrapper.text()).toContain('用户名');
    });

    it('应该包含密码字段', () => {
      const wrapper = mountRegister();
      expect(wrapper.text()).toContain('密码');
    });

    it('应该包含昵称字段', () => {
      const wrapper = mountRegister();
      expect(wrapper.text()).toContain('昵称');
    });

    it('应该包含邮箱字段', () => {
      const wrapper = mountRegister();
      expect(wrapper.text()).toContain('邮箱');
    });

    it('应该包含手机号字段', () => {
      const wrapper = mountRegister();
      expect(wrapper.text()).toContain('手机号');
    });
  });

  describe('交互功能', () => {
    it('应该有注册按钮', () => {
      const wrapper = mountRegister();
      expect(wrapper.find('.submit-btn').text()).toBe('注册');
    });

    it('应该有登录链接', () => {
      const wrapper = mountRegister();
      expect(wrapper.text()).toContain('已有账号');
      expect(wrapper.text()).toContain('去登录');
    });

    it('应该有用户协议链接', () => {
      const wrapper = mountRegister();
      expect(wrapper.text()).toContain('用户服务协议');
      expect(wrapper.text()).toContain('隐私政策');
    });
  });

  describe('组件状态', () => {
    it('应该有loading状态', () => {
      const wrapper = mountRegister();
      expect(wrapper.vm.loading).toBeDefined();
      expect(typeof wrapper.vm.loading).toBe('boolean');
    });

    it('应该有agreedToTerms状态', () => {
      const wrapper = mountRegister();
      expect(wrapper.vm.agreedToTerms).toBeDefined();
      expect(typeof wrapper.vm.agreedToTerms).toBe('boolean');
    });

    it('应该有registerForm数据', () => {
      const wrapper = mountRegister();
      expect(wrapper.vm.registerForm).toBeDefined();
      expect(wrapper.vm.registerForm).toHaveProperty('username');
      expect(wrapper.vm.registerForm).toHaveProperty('password');
      expect(wrapper.vm.registerForm).toHaveProperty('email');
      expect(wrapper.vm.registerForm).toHaveProperty('phone');
      expect(wrapper.vm.registerForm).toHaveProperty('nickname');
    });
  });

  describe('方法', () => {
    it('注册失败时保留表单并停止后续跳转', async () => {
      const { ElMessage } = await import('element-plus');
      const wrapper = mountRegister();
      wrapper.vm.agreedToTerms = true;
      mockRegister.mockResolvedValueOnce(null);
      await wrapper.vm.handleRegister();
      expect(mockRegister).toHaveBeenCalledOnce();
      expect(ElMessage.success).not.toHaveBeenCalled();
      expect(ElMessage.error).toHaveBeenCalledWith('注册失败');
      expect(mockLogin).not.toHaveBeenCalled();
      expect(mockPush).not.toHaveBeenCalled();
      expect(wrapper.vm.loading).toBe(false);
      wrapper.unmount();
    });

    it('后端注册已返回登录用户时直接进入首页', async () => {
      const wrapper = mountRegister();
      wrapper.vm.agreedToTerms = true;
      mockRegister.mockResolvedValueOnce({ code: 200, data: { user: { id: 1 } } });
      await wrapper.vm.handleRegister();
      expect(mockLogin).not.toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith('/');
      wrapper.unmount();
    });

    it('应该有handleRegister方法', () => {
      const wrapper = mountRegister();
      expect(typeof wrapper.vm.handleRegister).toBe('function');
    });
  });
});
