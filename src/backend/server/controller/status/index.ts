import getCpuInfo from './state/CPU.js';
import getGPU from './state/GPU.js';
import getNetwork from './state/networkStats.js';
import getSwapInfo from './state/SWAP.js';
import getMemUsage from './state/RAM.js';
import getNodeInfo from './state/NodeInfo.js';
import getOtherInfo from './state/OtherInfo.js';
import { getFsSize } from './state/FsSize.js';

/**
 * 获取一次完整的系统状态信息
 */
export async function getSystemStatus() {
  const [cpuInfo, gpuInfo, swapInfo, ramInfo, diskSizeInfo, nodeInfo, otherInfo, networkInfo] =
    await Promise.all([
      getCpuInfo(),
      getGPU(),
      getSwapInfo(),
      getMemUsage(),
      getFsSize(),
      getNodeInfo(),
      getOtherInfo(),
      getNetwork(),
    ]);

  return {
    cpuInfo,
    gpuInfo,
    swapInfo,
    ramInfo,
    diskSizeInfo,
    nodeInfo,
    networkInfo,
    otherInfo,
  };
}

class StateController {
  // 系统状态
  async sysInfo(ctx: any) {
    ctx.body = {
      code: 200,
      message: 'success',
      data: await getSystemStatus(),
    };
  }
}

export default new StateController();
