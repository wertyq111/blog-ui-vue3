<!-- 仅持有报告权限的后台用户可读取原始证据 -->
<template>
  <section class="snap">
    <div class="bar">
      <strong>复核与证据</strong>
      <AnimalTag type="success">仅用存档 · 零检索</AnimalTag>
      <div v-if="batches.length" class="batch">
        <AnimalSelect v-model="key" :options="options" filterable :disabled="busy" />
      </div>
      <Button size="small" type="default" :disabled="busy" @click="refresh()">刷新</Button>
    </div>
    <p v-if="error || loading || !batch" role="status">
      {{ error || (loading ? "正在读取批次…" : "暂无可用快照") }}
    </p>
    <template v-if="data && batch">
      <div class="stats">
        <div v-for="item in stats" :key="item[0]">
          {{ item[0] }}
          <b>{{ item[1] }}</b>
        </div>
      </div>
      <div v-if="data.strict != null" class="scope-note">
        <AnimalTag :type="data.strict ? 'info' : 'success'">
          {{ data.strict ? "按业务目标计数" : "按原获客规则计数" }}
        </AnimalTag>
        <span v-if="data.metrics.net">
          正式 {{ data.metrics.net }} 家中，{{ data.eligible }} 家符合本批严格业务条件，{{ data.ungraded }} 家业务关系未分级。
        </span>
        <span v-else>本批暂无正式新增。</span>
        <span>采购意向另行核实。</span>
      </div>
      <p>原店找回、独立拓展 C 已含在正式净新增中。B 升 A 不重复计数，销售试探不计入正式客户。</p>
      <details v-if="hasVersions">
        <summary>版本记录 · {{ data.versions?.rule_version || "未记录规则版本" }}</summary>
        <p>
          程序 {{ data.versions?.program_version || "未记录" }}
          <br />
          镜像 {{ data.versions?.image_version || "未记录" }}
          {{ data.versions?.image_digest || "" }}
        </p>
      </details>
      <p v-else>该历史批次未记录运行版本</p>
      <div class="bar actions">
        <Button type="primary" size="small" @click="opened = !opened">
          {{ opened ? "收起明细" : "查看企业证据" }} · {{ data.rows.length }}
        </Button>
        <template v-if="hasPerm('radar:task')">
          <Button
            type="default"
            size="small"
            :disabled="busy"
            @click="prepare('snapshot_replay', [batch])"
          >
            离线回放本批
          </Button>
          <Button
            v-if="batch.reviewable && data.can_review"
            type="default"
            size="small"
            :disabled="!batch.pending || busy"
            @click="prepare('pending_review', [batch])"
          >
            复核本批待查 · {{ batch.pending }}
          </Button>
          <Button
            v-if="group.length"
            type="default"
            size="small"
            :disabled="busy"
            @click="prepare('pending_review', group)"
          >
            复核{{ scope(batch) }}可复核批次 · {{ group.length }} 批
          </Button>
        </template>
      </div>
      <p v-if="batch.pending && !batch.reviewable">该批次仅可离线回放，保留原目标和待查记录。</p>
      <div v-if="opened">
        <div class="filters">
          <AnimalSelect v-model="state" :options="choices('全部状态', data.rows.map(status))" />
          <AnimalSelect
            v-model="tier"
            :options="
              choices(
                '主体及电话',
                data.rows.map((r) => r.tier)
              )
            "
          />
          <AnimalSelect
            v-model="grade"
            :options="
              choices(
                '业务关系',
                data.rows.map((r) => r.grade)
              )
            "
          />
          <AnimalSelect v-model="intent" :options="choices('采购意向', data.rows.map(purchase))" />
        </div>
        <p>筛选结果 {{ rows.length }} 家 · 主体及电话、业务关系、采购意向分别判定。</p>
        <div class="scroll">
          <table>
            <thead>
              <tr>
                <th>企业</th>
                <th>状态</th>
                <th>主体及电话</th>
                <th>业务关系</th>
                <th>采购意向</th>
                <th>来源</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in rows" :key="r.shop">
                <td>
                  {{ r.name }}
                  <small>{{ r.shop }}</small>
                </td>
                <td>
                  <AnimalTag
                    :type="r.hold ? 'warning' : r.formal || r.promoted ? 'success' : 'info'"
                  >
                    {{ status(r) }}
                  </AnimalTag>
                </td>
                <td>{{ r.tier }}</td>
                <td>{{ r.grade }}</td>
                <td>{{ purchase(r) }}</td>
                <td><Button size="small" type="default" @click="row = r">查证据</Button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
    <div v-if="job" class="bar notice" role="status">
      <AnimalTag :type="getTaskStatusMeta(job.status).tagType">
        {{ getTaskStatusMeta(job.status).label }}
      </AnimalTag>
      {{ job.taskId }} ·
      {{ job.shortfallReason || job.errorMessage || job.pauseReason || "等待处理" }}
      <span v-if="job.effectiveNewCount">同步{{ getSyncStatusMeta(job.syncStatus).label }}</span>
      <template v-if="job.reportAvailable && hasPerm('radar:report')">
        <Button
          size="small"
          type="default"
          :loading="downloading === 'excel'"
          @click="downloadReport('excel')"
        >
          下载 Excel
        </Button>
        <Button
          size="small"
          type="default"
          :loading="downloading === 'html'"
          @click="downloadReport('html')"
        >
          下载 HTML
        </Button>
      </template>
      <RouterLink to="/lead-acquisition/tasks">任务与报告</RouterLink>
    </div>
    <AdminAnimalModal
      :visible="!!row"
      :title="row?.name || '核实证据'"
      width="780px"
      :show-footer="false"
      @update:visible="row = null"
    >
      <div v-if="row" class="proof">
        <p>{{ status(row) }} · {{ row.tier }} · {{ row.grade }} · {{ purchase(row) }}</p>
        <p v-if="row.reason">{{ row.reason }}</p>
        <p v-if="row.hold || !(row.promoted || row.formal)">
          当前证据供复查，请先核对正式名单及外呼状态。
        </p>
        <div v-for="(fact, i) in row.facts" :key="i" class="fact">
          <strong>{{ fact.kind }}</strong>
          <div>
            {{ fact.value }}
            <small>{{ fact.basis }}</small>
            <a v-if="fact.url" :href="fact.url" target="_blank" rel="noopener noreferrer">
              {{ fact.url }}
            </a>
          </div>
        </div>
        <p v-if="!row.facts.length">该快照未保存可展示的证据</p>
      </div>
    </AdminAnimalModal>
    <AdminAnimalModal
      :visible="!!plan"
      :title="plan?.mode === 'pending_review' ? '复核并自动转正' : '回放快照'"
      width="530px"
      confirm-text="确认执行"
      :confirm-disabled="busy"
      @update:visible="plan = null"
      @confirm="submit"
    >
      <template v-if="plan">
        <p>{{ scope(plan.sources[0]) }} · {{ plan.sources.length }} 批</p>
        <p class="sources">{{ plan.sources.map((s) => s.key).join("、") }}</p>
        <p v-if="plan.mode === 'pending_review'">
          共 {{ plan.sources.reduce((sum, item) => sum + item.pending, 0) }} 条待查记录。
          按店铺去重后沿用来源批次的核实标准，仅复核原店。通过后将自动入库并同步至{{
            scope(plan.sources[0])
          }}名单。未通过的保留待查。
        </p>
        <p v-else>使用当前规则重新生成报告，原快照及正式名单保持不变。</p>
        <p>仅使用已有证据，不发起搜索或模型调用。</p>
      </template>
    </AdminAnimalModal>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { Button } from "animal-island-vue";
import AnimalSelect from "@/components/AnimalSelect/index.vue";
import AnimalTag from "@/components/AnimalTag/index.vue";
import AdminAnimalModal from "@/components/AdminPage/AdminAnimalModal.vue";
import { hasPerm } from "@/utils/auth";
import { getTaskStatusMeta, getSyncStatusMeta } from "@/utils/radarAdmin";
import RadarAdminAPI from "@/api/radar/admin";
import {
  reviews,
  type EvidenceRow,
  type ReviewMode,
  type Snapshot,
  type SnapshotBatch,
} from "@/api/radar/reviews";
import type { LeadRadarTaskItem } from "@/types/api/radar-admin";

const emit = defineEmits<{ synced: [] }>();
const route = useRoute();
const batches = ref<SnapshotBatch[]>([]);
const key = ref("");
const data = ref<Snapshot | null>(null);
const error = ref("");
const loading = ref(false);
const opened = ref(false);
const busy = ref(false);
const downloading = ref<"" | "excel" | "html">("");
const job = ref<LeadRadarTaskItem | null>(null);
const row = ref<EvidenceRow | null>(null);
const plan = ref<{ mode: ReviewMode; sources: SnapshotBatch[] } | null>(null);
const tier = ref(""),
  grade = ref(""),
  intent = ref(""),
  state = ref("");
const scope = (b: SnapshotBatch) => (b.visibility === "public" ? "公开" : "私有");
const batch = computed(() => batches.value.find((b) => b.key === key.value));
const group = computed(() =>
  batches.value.filter((b) => b.reviewable && b.pending && b.visibility === batch.value?.visibility)
);
const options = computed(() =>
  batches.value.map((b) => ({ key: b.key, label: scope(b) + " · " + b.key }))
);
const hasVersions = computed(() =>
  Boolean(data.value?.versions && Object.keys(data.value.versions).length > 0)
);
const INTENT_LABELS: Record<string, string> = {
  confirmed_recent: "近期已证实",
  historical_or_expired: "历史/已过期",
  historical_expired: "历史/已过期",
  unconfirmed: "未证实",
};
const status = (r: EvidenceRow) =>
  r.promoted ? "已转正" : r.hold ? "暂缓联系" : r.formal ? "正式" : r.trial ? "试探" : "待查";
const purchase = (r: EvidenceRow) => INTENT_LABELS[r.intent] || r.intent || "未证实";
const choices = (label: string, list: string[]) => [
  { key: "", label },
  ...[...new Set(list)].sort().map((key) => ({ key, label: key })),
];
const rows = computed(
  () =>
    data.value?.rows.filter(
      (r) =>
        (!tier.value || r.tier === tier.value) &&
        (!grade.value || r.grade === grade.value) &&
        (!intent.value || purchase(r) === intent.value) &&
        (!state.value || status(r) === state.value)
    ) ?? []
);
const stats = computed(() => {
  if (!data.value) return [];
  const m = data.value.metrics;
  const items = [
    ["正式净新增", m.net],
    ["原店找回", m.recovered],
    ["独立拓展 C", m.peers],
    ["B 升 A", m.upgraded],
    ["销售试探", m.trials],
  ];
  if ("unit_cost" in data.value)
    items.push(
      ["检索次数", m.searches ?? "未知"],
      ["估算单客成本", data.value.unit_cost ?? "不可计算"]
    );
  return items;
});
let seq = 0,
  timer: ReturnType<typeof setTimeout> | undefined,
  disposed = false;
async function refresh(preferred = key.value || String(route.query.batch || "")) {
  const id = ++seq;
  loading.value = true;
  error.value = "";
  data.value = null;
  try {
    const result = await reviews.list();
    if (id !== seq) return;
    batches.value = result.batches;
    const next = batches.value.find((b) => b.key === preferred)?.key || batches.value[0]?.key || "";
    if (next === key.value) await load(next);
    else key.value = next;
  } catch {
    if (id === seq) error.value = "读取批次失败，请刷新重试";
  } finally {
    if (id === seq) loading.value = false;
  }
}
async function load(value: string) {
  const id = ++seq;
  tier.value = grade.value = intent.value = state.value = error.value = "";
  row.value = null;
  data.value = null;
  loading.value = true;
  try {
    if (!value) return;
    const detail = await reviews.detail(value);
    if (id === seq && detail.batch === value) data.value = detail;
  } catch {
    if (id === seq) error.value = "该批次快照暂不可用，请检查归档或稍后刷新";
  } finally {
    if (id === seq) loading.value = false;
  }
}
function prepare(mode: ReviewMode, sources: SnapshotBatch[]) {
  plan.value = { mode, sources };
}
let retry: { id: string; signature: string } | undefined;
async function submit() {
  if (!plan.value || busy.value) return;
  const { mode, sources } = plan.value;
  const keys = sources.map((b) => b.key);
  const signature = JSON.stringify([mode, keys]);
  if (retry?.signature !== signature) {
    retry = {
      id:
        "REV-" +
        Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
          n.toString(16).padStart(2, "0")
        ).join(""),
      signature,
    };
  }
  busy.value = true;
  error.value = "";
  plan.value = null;
  try {
    const task = await reviews.submit(retry.id, mode, keys);
    retry = undefined;
    await observe(task);
  } catch {
    busy.value = false;
    error.value = "提交未确认，请用相同选项重试或到任务中心核对";
  }
}
async function observe(task: LeadRadarTaskItem) {
  if (disposed) return;
  job.value = task;
  if (
    ["queued", "running", "deciding"].includes(task.status) ||
    (task.status === "completed" && ["pending", "syncing"].includes(task.syncStatus))
  ) {
    timer = setTimeout(async () => {
      try {
        await observe(await RadarAdminAPI.getTaskInfo(task.taskId, true));
      } catch {
        busy.value = false;
        error.value = "进度读取中断，请到任务中心查看";
      }
    }, 4000);
    return;
  }
  busy.value = false;
  if (task.effectiveNewCount && task.syncStatus === "synced") {
    emit("synced");
    await refresh(task.batchKey || key.value);
  }
}
async function downloadReport(kind: "excel" | "html") {
  if (!job.value || downloading.value) return;
  downloading.value = kind;
  error.value = "";
  try {
    await RadarAdminAPI.downloadTaskReport(job.value.taskId, kind);
  } catch {
    error.value = "报告下载失败，请到任务中心重试";
  } finally {
    downloading.value = "";
  }
}
watch(key, load);
watch(
  () => route.query.batch,
  (value) => {
    if (typeof value === "string") void refresh(value);
  }
);
onMounted(() => refresh());
onBeforeUnmount(() => {
  disposed = true;
  clearTimeout(timer);
});
</script>

<style scoped>
.scope-note {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  line-height: 1.6;
}
.snap {
  position: relative;
  z-index: 2;
  margin-top: 14px;
  background: #fffcf2;
  border: 2px solid var(--ai-border);
  border-radius: 22px;
  padding: 16px 20px;
  color: var(--ai-text);
  font-size: 14px;
  min-width: 0;
}
.bar,
.filters,
.stats {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.bar strong {
  font-size: 17px;
}
.batch {
  width: min(355px, 100%);
  margin-left: auto;
}
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(113px, 1fr));
  margin-top: 15px;
}
.stats div {
  background: #f5efde;
  padding: 10px 14px;
  border-radius: 15px;
  color: var(--ai-text-2);
  font-size: 12px;
}
.stats b {
  display: block;
  margin-top: 4px;
  font-size: 17px;
  color: var(--ai-primary-active);
}
p,
small {
  line-height: 1.65;
  overflow-wrap: anywhere;
}
p {
  margin: 9px 0;
}
small {
  display: block;
  color: var(--ai-text-2);
}
.actions,
.notice,
.filters {
  margin-top: 14px;
}
.filters > * {
  flex: 1 1 140px;
}
.scroll,
.sources,
.proof {
  overflow: auto;
  max-height: 50vh;
}
.sources {
  max-height: 140px;
}
table {
  width: 100%;
  min-width: 660px;
  text-align: left;
  border-collapse: collapse;
}
th {
  position: sticky;
  top: 0;
  background: #f5efde;
  z-index: 1;
}
td,
th {
  padding: 9px;
  border-bottom: 1px dashed var(--ai-border);
}
td:first-child {
  max-width: 290px;
  overflow-wrap: anywhere;
}
.fact {
  display: grid;
  grid-template-columns: 100px minmax(0, 1fr);
  gap: 12px;
  padding: 10px 0;
  border-top: 1px dashed var(--ai-border);
  overflow-wrap: anywhere;
}
a,
summary {
  color: var(--ai-primary-active);
  cursor: pointer;
}
@media (max-width: 700px) {
  .snap {
    padding: 12px;
  }
  .batch {
    width: 100%;
  }
  .fact {
    grid-template-columns: 1fr;
    gap: 4px;
  }
}
</style>
