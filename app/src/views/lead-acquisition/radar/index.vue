<!-- 获客雷达（智能获客中心管理集成页） -->
<template>
  <div class="page-card lead-radar-admin-page">
    <div class="lead-radar-admin-head">
      <div class="page-head">
        <div class="page-eyebrow">INTELLIGENT LEAD ACQUISITION</div>
        <h1 class="page-title">获客雷达</h1>
        <p class="page-desc">
          复用现有企业线索作战池与待核实候选池，支持按任务批次直达定位、筛选跟进与外呼状态同步。
        </p>
      </div>

      <div class="lead-radar-admin-actions">
        <Button
          v-hasPerm="'radar:task'"
          type="primary"
          size="small"
          @click="router.push('/lead-acquisition/create')"
        >
          <SystemIco name="plus" :size="13" />
          发起新获客
        </Button>
        <Button type="default" size="small" @click="router.push('/lead-acquisition/tasks')">
          任务中心
        </Button>
        <Button type="default" size="small" @click="handleOpenPendingDrawer">
          定位待核实池
        </Button>
        <Button type="default" size="small" @click="handleOpenPublicRadar">
          打开独立雷达页
        </Button>
      </div>
    </div>

    <SnapshotPanel v-if="hasPerm('radar:report')" @synced="refreshKey++" />
    <div class="lead-radar-embed-wrap">
      <PublicRadarPage :key="refreshKey" ref="radarPageRef" embedded />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { hasPerm } from "@/utils/auth";
import SnapshotPanel from "./snapshot-panel.vue";
import { useRoute, useRouter } from "vue-router";
import { Button } from "animal-island-vue";
import SystemIco from "@/components/AdminPage/SystemIco.vue";
import PublicRadarPage from "@/views/radar/index.vue";

defineOptions({ name: "lead-acquisition-radar" });

const refreshKey = ref(0);
const route = useRoute();
const router = useRouter();
const radarPageRef = ref<InstanceType<typeof PublicRadarPage> | null>(null);

function handleOpenPendingDrawer(): void {
  radarPageRef.value?.openPendingDrawer();
  router.replace({
    path: route.path,
    query: {
      ...route.query,
      drawer: "pending",
    },
  });
}

function handleOpenPublicRadar(): void {
  const query: Record<string, string> = {};
  const batch = Array.isArray(route.query.batch) ? route.query.batch[0] : route.query.batch;
  const drawer = Array.isArray(route.query.drawer) ? route.query.drawer[0] : route.query.drawer;
  if (typeof batch === "string" && batch.trim()) {
    query.batch = batch.trim();
  }
  if (typeof drawer === "string" && drawer.trim()) {
    query.drawer = drawer.trim();
  }
  const resolved = router.resolve({ path: "/radar/mic-radar", query });
  window.open(resolved.href, "_blank", "noopener,noreferrer");
}
</script>

<style scoped lang="scss">
.lead-radar-admin-head {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px 20px;
}

.lead-radar-admin-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding-top: 6px;
}

.lead-radar-embed-wrap {
  position: relative;
  z-index: 2;
  margin-top: 8px;
}

@media (max-width: 768px) {
  .lead-radar-admin-actions {
    width: 100%;
  }
}
</style>
