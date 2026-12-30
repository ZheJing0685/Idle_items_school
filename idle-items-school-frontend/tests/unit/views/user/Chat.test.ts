// @ts-nocheck
import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { wsManager } from '@/utils/websocket'
import { elementPlusStubs, lucideIconsStub, routerMock, routeMock } from '../../helpers/elementPlusMock'

const mockGetChats = vi.fn()
const mockGetMessages = vi.fn()
const mockSendMessage = vi.fn()
const mockMarkRead = vi.fn().mockResolvedValue({ code: 200 })

vi.mock('@/api/services/chat', () => ({
  default: {
    markAsRead: (...args: any[]) => mockMarkRead(...args),
    getChats: (...args: any[]) => mockGetChats(...args),
    getMessages: (...args: any[]) => mockGetMessages(...args),
    sendMessage: (...args: any[]) => mockSendMessage(...args),
  }
}))

vi.mock('@/store', () => ({
  useUserStore: () => ({
    user: {
      id: 1,
      nickname: '测试用户',
      username: 'testuser',
      avatar: null,
    }
  })
}))

vi.mock('@/utils/websocket', () => ({
  wsManager: {
    isConnected: () => true,
    subscribe: vi.fn(),
    unsubscribe: vi.fn(),
    send: vi.fn(),
    connect: vi.fn().mockResolvedValue(undefined),
    disconnect: vi.fn(),
  },
  wsService: {
    connect: vi.fn().mockResolvedValue(undefined),
    disconnect: vi.fn(),
    onMessage: vi.fn(),
  }
}))

vi.mock('@/api/config/axios', () => ({
  getToken: () => 'mock-token'
}))

vi.mock('vue-router', () => ({
  useRoute: () => routeMock,
  useRouter: () => routerMock,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}))

let Chat: any
beforeAll(async () => {
  const mod = await import('@/modules/messages/pages/Chat.vue')
  Chat = mod.default
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  mockGetChats.mockResolvedValue({
    code: 200,
    data: [
      {
        id: '1',
        buyerId: 1,
        sellerId: 2,
        buyerNickname: '测试用户',
        sellerNickname: '卖家用户',
        buyerUsername: 'testuser',
        sellerUsername: 'seller',
        lastMessage: '你好',
        lastMessageTime: new Date().toISOString(),
      }
    ]
  })
  mockGetMessages.mockResolvedValue({
    data: { content: [] }
  })
  mockSendMessage.mockResolvedValue({ code: 200 })
})

const mountChat = (options = {}) => {
  return mount(Chat, {
    global: {
      plugins: [createPinia()],
      stubs: {
        ...elementPlusStubs,
        ...lucideIconsStub,
      },
    },
    ...options,
  })
}

describe('Chat.vue 聊天页面', () => {
  describe('组件渲染', () => {
    it('应该渲染聊天页面', () => {
      const wrapper = mountChat()
      expect(wrapper.find('.chat-page').exists()).toBe(true)
    })

    it('应该显示左侧会话列表', () => {
      const wrapper = mountChat()
      expect(wrapper.find('.chat-sidebar').exists()).toBe(true)
    })

    it('应该显示右侧聊天窗口', () => {
      const wrapper = mountChat()
      expect(wrapper.find('.chat-main').exists()).toBe(true)
    })

    it('应该显示消息标题', () => {
      const wrapper = mountChat()
      expect(wrapper.find('.sidebar-header h3').text()).toBe('消息')
    })

    it('应该显示未选择会话提示', () => {
      const wrapper = mountChat()
      expect(wrapper.find('.no-chat-selected').exists()).toBe(true)
      expect(wrapper.find('.no-chat-selected').text()).toContain('选择一个会话开始聊天')
    })
  })

  describe('会话列表', () => {
    it('应该显示聊天列表', async () => {
      const wrapper = mountChat()
      await vi.waitFor(() => {
        expect(mockGetChats).toHaveBeenCalled()
      })
      expect(wrapper.vm.chatList.length).toBeGreaterThan(0)
    })

    it('应该加载聊天列表数据', async () => {
      const wrapper = mountChat()
      await vi.waitFor(() => {
        expect(mockGetChats).toHaveBeenCalled()
      })
      await wrapper.vm.$nextTick()
      expect(wrapper.vm.chatList.length).toBeGreaterThan(0)
    })

    it('chatList数据应正确设置', async () => {
      const wrapper = mountChat()
      await vi.waitFor(() => {
        expect(mockGetChats).toHaveBeenCalled()
      })
      await wrapper.vm.$nextTick()
      expect(wrapper.vm.chatList[0].id).toBe('1')
    })

    it('空列表时chatList为空', async () => {
      mockGetChats.mockResolvedValue({ code: 200, data: [] })
      const wrapper = mountChat()
      await vi.waitFor(() => {
        expect(mockGetChats).toHaveBeenCalled()
      })
      await wrapper.vm.$nextTick()
      expect(wrapper.vm.chatList.length).toBe(0)
    })
  })

  describe('方法存在性', () => {
    it('应该有selectChat方法', () => {
      const wrapper = mountChat()
      expect(typeof wrapper.vm.selectChat).toBe('function')
    })

    it('应该有sendMessage方法', () => {
      const wrapper = mountChat()
      expect(typeof wrapper.vm.sendMessage).toBe('function')
    })

    it('应该有getOtherUser方法', () => {
      const wrapper = mountChat()
      expect(typeof wrapper.vm.getOtherUser).toBe('function')
    })

    it('应该有formatTime方法', () => {
      const wrapper = mountChat()
      expect(typeof wrapper.vm.formatTime).toBe('function')
    })
  })

  describe('交互功能', () => {
    it.each(['array', 'page'])('按日期分组并按时间正序显示消息，兼容 %s 返回值', async (shape) => {
      const messages = [
        { id: 3, createdAt: '2026-01-02T08:00:00', content: '第三条' },
        { id: 1, createdAt: '2026-01-01T09:00:00', content: '第一条' },
        { id: 2, createdAt: '2026-01-01T10:00:00', content: '第二条' },
      ]
      mockGetMessages.mockResolvedValueOnce({ data: shape === 'array' ? messages : { content: messages } })
      const wrapper = mountChat()
      try {
        await vi.waitFor(() => expect(wrapper.vm.chatList).toHaveLength(1))
        await wrapper.vm.selectChat(wrapper.vm.chatList[0])
        expect(wrapper.findAll('.date-separator')).toHaveLength(2)
        expect(wrapper.findAll('.message-text').map(node => node.text())).toEqual(['第一条', '第二条', '第三条'])
      } finally {
        wrapper.unmount()
      }
    })

    it('推送、发送回执与迟到的历史记录按消息 ID 合并', async () => {
      let finishHistory
      mockGetMessages.mockReturnValueOnce(new Promise(resolve => { finishHistory = resolve }))
      const wrapper = mountChat()
      try {
        await vi.waitFor(() => expect(wrapper.vm.chatList).toHaveLength(1))
        const opening = wrapper.vm.selectChat(wrapper.vm.chatList[0])
        const receive = vi.mocked(wsManager.subscribe).mock.calls[0][1]
        const sent = { id: 21, chatId: '1', senderId: 1, content: '已发出', createdAt: '2026-01-01T09:01:00' }
        mockSendMessage.mockResolvedValueOnce({ code: 200, data: sent })
        wrapper.vm.newMessage = sent.content
        await wrapper.vm.sendMessage()
        receive(sent)
        receive({ ...sent, id: 22, senderId: 2, content: '收到', createdAt: '2026-01-01T09:02:00' })
        finishHistory({ data: { content: [sent, { ...sent, id: 20, content: '旧消息', createdAt: '2026-01-01T09:00:00' }] } })
        await opening
        expect(wrapper.findAll('.message-text').map(node => node.text())).toEqual(['旧消息', '已发出', '收到'])
      } finally {
        wrapper.unmount()
      }
    })

    it('切换会话时，先前聊天记录返回后只更新原会话', async () => {
      let finishFirst
      mockGetMessages.mockReturnValueOnce(new Promise(resolve => { finishFirst = resolve }))
      mockGetMessages.mockResolvedValueOnce({ data: [{ id: 2, content: '第二个会话', createdAt: '2026-01-02T08:00:00' }] })
      const wrapper = mountChat()
      try {
        await vi.waitFor(() => expect(wrapper.vm.chatList).toHaveLength(1))
        const first = wrapper.vm.chatList[0]
        const opening = wrapper.vm.selectChat(first)
        await wrapper.vm.selectChat({ ...first, id: '2' })
        finishFirst({ data: [{ id: 1, content: '第一个会话', createdAt: '2026-01-01T09:00:00' }] })
        await opening
        expect(wrapper.find('.message-text').text()).toBe('第二个会话')
        await wrapper.vm.selectChat(first)
        expect(wrapper.find('.message-text').text()).toBe('第一个会话')
        expect(mockGetMessages).toHaveBeenCalledTimes(2)
      } finally {
        wrapper.unmount()
      }
    })

    it('选择会话应设置currentChat', async () => {
      const wrapper = mountChat()
      await vi.waitFor(() => {
        expect(mockGetChats).toHaveBeenCalled()
      })
      const chat = wrapper.vm.chatList[0]
      await wrapper.vm.selectChat(chat)
      expect(wrapper.vm.currentChat).toEqual(chat)
    })

    it('发送中重复触发只提交一次，输入法选词不会发送', async () => {
      let finishSend
      mockSendMessage.mockReturnValueOnce(new Promise(resolve => { finishSend = resolve }))
      const wrapper = mountChat()
      try {
        await vi.waitFor(() => expect(wrapper.vm.chatList).toHaveLength(1))
        await wrapper.vm.selectChat(wrapper.vm.chatList[0])
        wrapper.vm.newMessage = '图书馆见'
        wrapper.vm.onMessageEnter({ isComposing: true })
        expect(mockSendMessage).not.toHaveBeenCalled()
        const sending = wrapper.vm.sendMessage()
        await wrapper.vm.sendMessage()
        expect(mockSendMessage).toHaveBeenCalledTimes(1)
        wrapper.vm.newMessage = '另外带上配件'
        finishSend({ code: 200 })
        await sending
        expect(wrapper.vm.newMessage).toBe('另外带上配件')
      } finally {
        wrapper.unmount()
      }
    })

    it('未打开会话的重复推送只增加一次未读', async () => {
      const wrapper = mountChat()
      try {
        await vi.waitFor(() => expect(wrapper.vm.chatList).toHaveLength(1))
        const receive = vi.mocked(wsManager.subscribe).mock.calls.find(([topic]) => topic === 'chat')[1]
        const message = { id: 61, chatId: '1', senderId: 2, content: '相机还在', createdAt: '2026-12-29T09:00:00' }
        receive(message)
        receive(message)
        expect(wrapper.vm.chatList[0].unreadCount).toBe(1)
        await wrapper.vm.selectChat(wrapper.vm.chatList[0])
        expect(mockMarkRead).toHaveBeenCalledWith('1')
        expect(wrapper.vm.chatList[0].unreadCount).toBe(0)
      } finally {
        wrapper.unmount()
      }
    })

    it('发送空消息不应调用API', async () => {
      const wrapper = mountChat()
      await vi.waitFor(() => {
        expect(mockGetChats).toHaveBeenCalled()
      })
      await wrapper.vm.selectChat(wrapper.vm.chatList[0])
      wrapper.vm.newMessage = ''
      await wrapper.vm.sendMessage()
      expect(mockSendMessage).not.toHaveBeenCalled()
    })

    it('发送消息后应清空输入', async () => {
      const wrapper = mountChat()
      await vi.waitFor(() => {
        expect(mockGetChats).toHaveBeenCalled()
      })
      await wrapper.vm.selectChat(wrapper.vm.chatList[0])
      wrapper.vm.newMessage = '测试消息'
      await wrapper.vm.sendMessage()
      expect(wrapper.vm.newMessage).toBe('')
    })
  })

  describe('getOtherUser方法', () => {
    it('当chat为null时返回空对象', () => {
      const wrapper = mountChat()
      expect(wrapper.vm.getOtherUser(null)).toEqual({})
    })

    it('当用户是买家时返回卖家信息', () => {
      const wrapper = mountChat()
      const chat = { buyerId: 1, sellerId: 2, sellerNickname: '卖家', sellerUsername: 'seller' }
      const result = wrapper.vm.getOtherUser(chat)
      expect(result.id).toBe(2)
      expect(result.nickname).toBe('卖家')
    })
  })

  describe('消息格式化', () => {
    it('formatTime对于空值返回空字符串', () => {
      const wrapper = mountChat()
      expect(wrapper.vm.formatTime(null)).toBe('')
      expect(wrapper.vm.formatTime('')).toBe('')
    })

    it('formatMessageTime对于空值返回空字符串', () => {
      const wrapper = mountChat()
      expect(wrapper.vm.formatMessageTime('')).toBe('')
    })

    it('formatMessageTime格式化时间字符串', () => {
      const wrapper = mountChat()
      const time = wrapper.vm.formatMessageTime('2024-01-15T10:30:00')
      expect(time).toContain(':')
    })
  })
})
