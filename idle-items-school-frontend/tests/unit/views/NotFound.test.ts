import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import NotFound from '@/router/NotFound.vue';

const { back, replace } = vi.hoisted(() => ({back:vi.fn(),replace:vi.fn()}));
vi.mock('vue-router', () => ({useRouter: () => ({back,replace})}));
const mountNotFound = () => mount(NotFound, {global:{stubs:{RouterLink:{props:['to'],template:'<a :href="to"><slot /></a>'}}}});
beforeEach(() => {vi.clearAllMocks(); window.history.replaceState(null, '');});

describe('页面不存在', () => {
  it('展示页面状态、说明与校园插画', () => {
    const wrapper = mountNotFound();
    expect(wrapper.find('strong').text()).toBe('404');
    expect(wrapper.find('h1').text()).toBe('页面不存在');
    expect(wrapper.text()).toContain('链接可能已失效');
    expect(wrapper.find('img').attributes('src')).toContain('campus.png');
    expect(wrapper.find('img').attributes('alt')).toBe('');
  });
  it('提供可访问的返回首页链接', () => {
    const wrapper = mountNotFound();
    expect(wrapper.find('a').attributes('href')).toBe('/');
    expect(wrapper.find('a').text()).toBe('返回首页');
  });
  it('从其他页面进入时返回上一页', async () => {
    window.history.replaceState({back:'/items'}, '');
    const wrapper = mountNotFound();
    await wrapper.find('button').trigger('click');
    expect(back).toHaveBeenCalledOnce();
    expect(replace).not.toHaveBeenCalled();
  });
  it('直接访问失效链接时回到首页', async () => {
    const wrapper = mountNotFound();
    await wrapper.find('button').trigger('click');
    expect(replace).toHaveBeenCalledWith('/');
    expect(back).not.toHaveBeenCalled();
  });
});
