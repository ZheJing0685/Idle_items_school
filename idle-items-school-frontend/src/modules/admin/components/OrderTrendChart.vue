<template>
  <div ref="chartRef" class="echarts-container"></div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue';
import type { PropType } from 'vue';
import type { OrderTrendItem } from '@/types/admin';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import {
  TooltipComponent,
  LegendComponent,
  GridComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { useThemeColor } from '@/composables/useThemeColor';

echarts.use([
  LineChart,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  CanvasRenderer,
]);

const props = defineProps({
  data: {
    type: Array as PropType<OrderTrendItem[]>,
    default: () => [],
  },
});

const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: echarts.ECharts | null = null;
let resizeObserver: ResizeObserver | undefined;
const { trendColors } = useThemeColor();

const initChart = () => {
  if (!chartRef.value) return;

  chartInstance = echarts.init(chartRef.value);
  updateChart();
};

const updateChart = () => {
  if (!chartInstance) return;

  const dates = props.data.map((item) => item.date);
  const orderCounts = props.data.map((item) => item.count);
  const amounts = props.data.map((item) => item.amount);

  const option = {
    animation: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    textStyle: {
      fontFamily: getComputedStyle(document.documentElement)
        .getPropertyValue('--font-body')
        .trim(),
      fontSize: 12,
      color: '#586b82',
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
    },
    legend: {
      data: ['订单数', '交易额'],
      top: 2,
      right: 0,
      itemWidth: 18,
      itemHeight: 9,
      textStyle: { color: '#586b82', fontSize: 12 },
    },
    grid: {
      left: 4,
      right: 8,
      bottom: 8,
      top: 46,
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: dates,
      boundaryGap: false,
      axisLine: { lineStyle: { color: '#dce5f0' } },
      axisTick: { show: false },
      axisLabel: { color: '#586b82', hideOverlap: true },
    },
    yAxis: [
      {
        type: 'value',
        position: 'left',
        splitLine: { lineStyle: { color: '#e1e8f2', type: 'dashed' } },
        axisLabel: { color: '#586b82' },
      },
      {
        type: 'value',
        position: 'right',
        splitLine: { show: false },
        axisLabel: {
          formatter: (value: number) => '¥' + value,
          color: '#586b82',
        },
      },
    ],
    series: [
      {
        name: '订单数',
        type: 'line',
        smooth: true,
        symbolSize: 5,
        lineStyle: { width: 2 },
        areaStyle: { opacity: 0.07 },
        data: orderCounts,
        itemStyle: { color: trendColors().count },
      },
      {
        name: '交易额',
        type: 'line',
        smooth: true,
        symbolSize: 5,
        lineStyle: { width: 2 },
        areaStyle: { opacity: 0.03 },
        yAxisIndex: 1,
        data: amounts,
        itemStyle: { color: trendColors().amount },
      },
    ],
  };

  chartInstance.setOption(option);
};

const handleResize = () => {
  chartInstance?.resize();
};

watch(() => props.data, updateChart, { deep: true });

onMounted(() => {
  initChart();
  resizeObserver = new ResizeObserver(handleResize);
  if (chartRef.value) resizeObserver.observe(chartRef.value);
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  chartInstance?.dispose();
  resizeObserver?.disconnect();
});
</script>

<style scoped src="../styles/admin-charts.css"></style>
