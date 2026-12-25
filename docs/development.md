# 开发与测试

[返回项目首页](../README.md)

## 环境与测试

需要 Node.js 22 或更高版本。插件采用 ESM，不需要安装第三方依赖或执行构建。在项目根目录运行：

```sh
node --test test/*.test.mjs
node --check client.js
node --check lib/service.js
```

测试使用合成凭据、临时状态目录和假接口，不需要真实米游社账号。客户端单元测试检查组件描述与回调，不代表实际浏览器布局、官方极验或线上签到已验收。涉及 UI 与宿主接口的改动，另在现有 DSH 界面验证；渠道、登录和签到应分别说明是否经过实测。

## 项目结构

| 路径 | 职责 |
| --- | --- |
| [`index.js`](../index.js) / [`cordis.patch.yml`](../cordis.patch.yml) | DSH 宿主入口与插件挂载配置 |
| [`client.js`](../client.js) | 侧栏面板、配置保存与手动操作 |
| [`lib/service.js`](../lib/service.js) | Owner 路由、帐号状态与签到执行 |
| [`lib/sms-login.js`](../lib/sms-login.js) / [`lib/sms-flow.js`](../lib/sms-flow.js) | 短信协议与临时登录流程 |
| [`lib/captcha-frame.js`](../lib/captcha-frame.js) | 隔离的官方人工验证文档 |
| [`lib/mys.js`](../lib/mys.js) / [`lib/community.js`](../lib/community.js) | 游戏与大别野协议；社区写入固定为 `gid=5` |
| [`lib/scheduler.js`](../lib/scheduler.js) / [`lib/run-policy.js`](../lib/run-policy.js) | 定时计划与范围完成规则 |
| [`lib/store.js`](../lib/store.js) | 本地状态持久化与旧配置迁移 |
| [`lib/genshin.js`](../lib/genshin.js) | 绑定区服、战绩只读请求与角色装备字段白名单 |
| [`lib/roster-archive.js`](../lib/roster-archive.js) | 按账号隔离的角色与装备快照、格式校验、原子写入与解绑清理 |
| [`lib/wishes.js`](../lib/wishes.js) | 本机祈愿预览、合并、统计、分页与独立存储 |

## 宿主接口

以下路由用于已认证的 DSH 面板，**不是公共 API**。

| 方法及路径 | 用途 |
| --- | --- |
| `GET /api/mys/status` | 读取状态、配置、`checkinProtocol: 1` 及配置、账号版本 |
| `POST /api/mys/logout` | 删除登录前二次确认，提交 `{accountRevision}`；旧版本面板须刷新。退出分别清理角色装备和祈愿文件，失败分别返回 `rosterWarning`、`wishesWarning`，不阻止退出 |
| `POST /api/mys/config/checkin` | 提交 `{config,configRevision}`，仅在版本一致且原子保存成功后应用 |
| `POST /api/mys/run/checkin` | 提交 `{gameIds,dabieye,accountRevision}`，宿主核对账号与已保存项目后才开始执行 |
| `POST /api/mys/community/captcha` | 仅接收当前大别野挑战的 `{action,challengeId,result?}`，一次性提交或取消；回执不是签到结果 |
| `POST /api/mys/genshin/characters` | `{accountRevision,uid?,region?}`；已绑定的目标成功返回角色、30 分钟临时 `rosterId` 和首批 `cursor` |
| `POST /api/mys/genshin/details` | `{accountRevision,rosterId,cursor}`，宿主选择原列表中至多 20 名，成功后换游标；`done` 标记本轮结束，`partial` 表示本批存在缺失 |
| `POST /api/mys/genshin/snapshots` | `{accountRevision,action:'read'}` 只读取本账号本地记录，不签发更新授权；`{accountRevision,action:'finish',rosterId,cursor}` 用末批返回的游标确认一次，只保存宿主暂存的详情，`retained` 表示保留旧详情 |
| `POST /api/mys/genshin/captcha` | `{accountRevision,challengeId,action,result?}`，仅恢复原读请求一次，不重用服务端凭据 |
| `POST /api/mys/genshin/wishes` | `{accountRevision,action,...}`；`list` 列出当前档案，`read/clear` 指定 `region,uid`，`read` 支持 `pool,star,page`（从 0 起）；`preview` 指定 `rosterId,version,entry`；`import` 仅凭本账号相同 `rosterId` 和五分钟一次性 `previewId` 确认 |

角色列表和详情确认成功响应中的 `unsaved: true` 表示只在当前会话展示。仅验证成功的新列表签发 30 分钟授权，不因写盘失败延长。未保存列表的详情不会写入旧列表。读档损坏返回 `roster-storage`，不覆盖原文件。确认删除登录时清理该账号正式角色文件和匹配该账号 UUID v4 格式的临时副本。

旧的配置及手动签到路由不提供回退。版本或目标冲突不自动重试。游戏与大别野共用一次运行的锁，但保留独立结果。只有大别野接口明确返回可处理的验证请求时，才等待人工极验；其它验证停止后续写入。验证码、验证结果和签到续跑凭证不持久化。

## 提交与反馈

提交变更前运行相关测试；涉及保存、迁移、账号切换或写入边界时，增加对应的离线回归用例。报告中不要附带本机状态文件、账号数据或真实验证码。反馈与脱敏建议见[使用指南](usage.md#反馈问题)。第三方来源和许可见[第三方声明](../THIRD_PARTY_NOTICES.md)。
