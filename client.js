/**
 * Browser half of MiHoYo Journal.
 *
 * Registers the 米游社 sidebar panel and uses owner-only Host routes.
 * Long-term credentials never cross this boundary.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-mys-checkin',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback } = React

    const PLUGIN_ID = '@local/dsh-mys-checkin'
    const APP_NAME = 'MiHoYo Journal'
    const NS = 'mys-checkin'

    const CSS = `
.mys-section{max-width:820px;color:var(--dsw-alias-label-primary);display:flex;flex-direction:column;gap:14px}
.mys-head{display:flex;flex-direction:column;gap:4px}
.mys-title{margin:0;font-size:18px;font-weight:600;line-height:26px}
.mys-intro{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary)}
.mys-settings-group{display:flex;flex-direction:column;gap:8px}
.mys-card-head{display:flex;align-items:flex-start;gap:12px}
.mys-card-head-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.mys-card-title{margin:0;font-size:14px;font-weight:600;line-height:22px}
.mys-card-desc{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.mys-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.mys-btn{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:36px;padding:0 14px;font:inherit;font-size:14px;line-height:22px;border-radius:var(--dsw-radius-md,8px);cursor:pointer;white-space:nowrap;transition:background .12s ease,color .12s ease,border-color .12s ease}
.mys-btn:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#4d6bfe));outline-offset:2px}
.mys-btn[disabled]{opacity:.5;cursor:default}
.mys-btn-sm{height:28px;padding:0 10px;font-size:12px;line-height:18px;border-radius:var(--dsw-radius-sm,6px)}
.mys-btn-outline{border:.5px solid var(--dsw-alias-border-l3);background:transparent;color:var(--dsw-alias-label-primary)}
.mys-btn-outline:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.08))}
.mys-btn-primary{border:.5px solid transparent;background:var(--dsw-alias-button-primary-fill,#4d6bfe);color:var(--dsw-alias-label-primary-foreground,#fff);font-weight:500}
.mys-btn-primary:hover{background:var(--dsw-alias-button-primary-hover,#3f5ae0)}
.mys-btn-ghost{border:.5px solid transparent;background:transparent;color:var(--dsw-alias-label-primary)}
.mys-btn-ghost:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.08))}
.mys-danger-text{color:var(--dsw-alias-state-error-primary,#d93026)}
.mys-account{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;line-height:20px;min-width:0;max-width:100%}
.mys-meta{color:var(--dsw-alias-label-tertiary);font-size:12px}
.mys-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.mys-row-label{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.mys-row-title{font-size:13px;line-height:20px}
.mys-row-desc{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.mys-row input[type=checkbox]{flex:none;width:15px;height:15px;margin:0;cursor:pointer;accent-color:var(--dsw-alias-button-primary-fill,#4d6bfe)}
.mys-switch{position:relative;flex:none;box-sizing:border-box;width:36px;height:20px;padding:0;border:none;border-radius:999px;cursor:pointer;background:var(--dsw-alias-border-selected);transition:background .15s ease}
.mys-switch[aria-checked=true]{background:var(--dsw-alias-brand-primary)}
.mys-switch:disabled{opacity:.5;cursor:default}
.mys-switch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d8dff);outline-offset:2px}
.mys-knob{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-switch-thumb);transition:transform .15s ease}
.mys-switch[aria-checked=true] .mys-knob{transform:translateX(16px)}
.mys-window{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.mys-time{box-sizing:border-box;font:inherit;font-size:12px;height:28px;padding:0 8px;border-radius:6px;border:.5px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1,transparent);color:var(--dsw-alias-label-primary)}
.mys-time:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary,#4d6bfe));outline-offset:1px}
.mys-banner{box-sizing:border-box;border-radius:10px;padding:10px 12px;font-size:13px;line-height:20px;display:flex;flex-direction:column;gap:6px;border:.5px solid transparent}
.mys-banner[hidden]{display:none}
.mys-banner[data-tone=error]{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent);border-color:var(--dsw-alias-state-error-secondary);color:var(--dsw-alias-state-error-primary)}
.mys-banner[data-tone=warn]{background:var(--dsw-alias-state-warn-tertiary);border-color:var(--dsw-alias-state-warn-secondary);color:var(--dsw-alias-state-warn-label)}
.mys-banner[data-tone=ok]{background:var(--dsw-alias-state-success-tertiary);border-color:var(--dsw-alias-state-success-secondary);color:var(--dsw-alias-state-success-primary)}
.mys-banner-actions{display:flex;gap:8px;flex-wrap:wrap}
.mys-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:10px}
.mys-field{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--dsw-alias-label-tertiary)}
.mys-input{box-sizing:border-box;font:inherit;font-size:12px;height:28px;padding:0 8px;border-radius:6px;border:.5px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1,transparent);color:var(--dsw-alias-label-primary);width:100%}
.mys-input:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary,#4d6bfe));outline-offset:1px}
.mys-table{width:100%;border-collapse:collapse;font-size:12px}
.mys-table th{text-align:left;font-weight:500;color:var(--dsw-alias-label-tertiary);padding:4px 6px;border-bottom:.5px solid var(--dsw-alias-border-l2)}
.mys-table td{padding:4px 6px;border-bottom:.5px solid var(--dsw-alias-border-l2)}
.mys-tag{display:inline-block;font-size:11px;line-height:16px;padding:0 6px;border-radius:6px;background:var(--dsw-alias-bg-layer-3,#eceff3);color:var(--dsw-alias-label-secondary,#4b5563)}
.mys-tag[data-tone=ok]{background:var(--dsw-alias-state-success-tertiary);color:var(--dsw-alias-state-success-primary)}
.mys-tag[data-tone=warn]{background:var(--dsw-alias-state-warn-tertiary);color:var(--dsw-alias-state-warn-label)}
.mys-tag[data-tone=error]{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 13%,transparent);color:var(--dsw-alias-state-error-primary)}
.mys-logs{max-height:200px;overflow:auto;display:flex;flex-direction:column;gap:4px;font-size:12px;line-height:18px;font-family:var(--ds-font-family-code)}
.mys-log{display:flex;gap:8px}
.mys-log-time{color:var(--dsw-alias-label-tertiary);flex:none}
.mys-log[data-level=warn] .mys-log-text{color:var(--dsw-alias-state-warn-label)}
.mys-log[data-level=error] .mys-log-text{color:var(--dsw-alias-state-error-primary)}
.mys-empty{font-size:12px;color:var(--dsw-alias-label-tertiary)}
.mys-overlay{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,.45);padding:24px}
.mys-captcha-viewport[data-active=false]{height:0;overflow:hidden}
.mys-captcha-start{font:inherit;color:inherit;border:1px solid currentColor;background:transparent;border-radius:6px;padding:6px 12px;cursor:pointer}
.mys-captcha-frame{width:100%;height:420px;border:0;background:#fff;border-radius:8px}
.mys-dialog form{display:flex;flex-direction:column;gap:12px}
.mys-dialog{max-height:calc(100dvh - 48px);overflow:auto;box-sizing:border-box;width:min(380px,100%);background:var(--dsw-alias-bg-layer-1,#fff);border-radius:14px;padding:20px;display:flex;flex-direction:column;gap:12px;box-shadow:0 24px 60px rgba(0,0,0,.35);color:var(--dsw-alias-label-primary)}
.mys-dialog-title{margin:0;font-size:16px;font-weight:600}
.mys-dialog-foot{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}
.mys-hint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.mys-list{display:flex;flex-direction:column;gap:8px}
.mys-page{
  --mys-brand:var(--dsw-alias-brand-primary);
  --mys-soft:color-mix(in srgb,var(--mys-brand) 8%,transparent);
  --mys-line:var(--dsw-alias-border-l1);
  container:mys / inline-size;box-sizing:border-box;height:100%;min-width:0;overflow:auto;
  display:flex;flex-direction:column;gap:14px;padding:24px clamp(12px,3%,32px) 36px;
  color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;
  background:linear-gradient(165deg,var(--mys-soft),transparent 380px),var(--dsw-alias-bg-base);
}
.mys-page>:not(.mys-overlay){box-sizing:border-box;width:100%;max-width:880px;margin-inline:auto;flex:none}
.mys-page-head,.mys-overview,.mys-plan-head,.mys-plan-footer{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px}
.mys-page-title{display:flex;align-items:center;gap:10px;margin:0;font-size:21px;font-weight:650;line-height:30px}
.mys-page-title img{border-radius:10px}
.mys-switcher{display:flex;gap:4px;flex-wrap:wrap;padding:3px;border-radius:11px;background:var(--dsw-alias-bg-layer-2)}
.mys-switcher .mys-btn{border-color:transparent;font-weight:500}
.mys-switcher [aria-pressed=true]{background:var(--dsw-alias-bg-layer-1);border-color:var(--mys-line);color:var(--mys-brand);box-shadow:0 1px 3px var(--mys-line)}
.mys-page-section.mys-gs{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;min-width:0}
.mys-gs-split{display:grid;grid-template-columns:minmax(210px,0.85fr) minmax(0,1.15fr);align-items:start;gap:12px}
.mys-gs-split .mys-roster-grid{max-height:68vh;overflow-y:auto;grid-template-columns:1fr}
.mys-gs-detail{display:grid;gap:10px;min-width:0}
.mys-gs .mys-character{cursor:pointer;width:100%;font:inherit;text-align:start;color:inherit}
.mys-gs .mys-character[aria-pressed=true]{background:var(--mys-soft);border-color:var(--mys-brand)}
.mys-gs-item{display:flex;align-items:center;gap:10px;min-width:0}
.mys-gs-item .mys-avatar{width:46px;height:46px;border-radius:10px}
.mys-gs-sub{display:flex;flex-wrap:wrap;gap:4px 12px;color:var(--dsw-alias-label-secondary);font-size:12px}
.mys-gs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,235px),1fr));gap:10px;align-items:start}
.mys-gs-grid .mys-btn{height:auto;min-height:28px;white-space:normal;overflow-wrap:anywhere}
.mys-wishes{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;font-size:13px}
.mys-wishes input[type=file]{max-width:100%;font:inherit;min-width:0}
.mys-wishes input::file-selector-button{background:var(--mys-soft);color:var(--mys-brand);border:1px solid var(--mys-line);padding:7px 12px;border-radius:8px;cursor:pointer}
.mys-wish-row{display:grid;align-items:center;grid-template-columns:minmax(128px,1fr) auto minmax(80px,1fr) minmax(64px,1fr);gap:10px;padding:9px 0;border-bottom:1px solid var(--mys-line);font-variant-numeric:tabular-nums}
.mys-wish-row time{font-size:12px;color:var(--dsw-alias-label-secondary)}
.mys-wish-row[data-stars='5'] strong{color:var(--dsw-alias-state-warn-label)}
@container mys (max-width:540px){.mys-wish-row{grid-template-columns:minmax(0,1fr) auto;gap:6px}}
@container mys (max-width:620px){.mys-gs-split{grid-template-columns:minmax(0,1fr)}.mys-gs-split .mys-roster-grid{display:none}}
.mys-gs-nav{display:flex;gap:clamp(2px,1.5cqi,14px);overflow-x:auto;scrollbar-width:thin;border-bottom:1px solid var(--mys-line)}
.mys-gs-nav .mys-btn{padding:0 10px 10px;flex:none;height:auto;border:0;border-bottom:2px solid transparent;border-radius:0;background:none;color:var(--dsw-alias-label-secondary)}
.mys-gs-nav .mys-btn[aria-pressed=true]{color:var(--mys-brand);border-color:currentColor;font-weight:650}
.mys-gs-nav .mys-btn:focus-visible{outline-offset:-2px}
.mys-gs-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,108px),1fr));gap:8px}
.mys-gs-tile,.mys-gs-block{display:grid;gap:7px;padding:12px;border-radius:12px;color:inherit;background:var(--dsw-alias-bg-base);border:1px solid var(--mys-line);min-width:0;text-align:start;font:inherit;font-size:13px}
.mys-gs-tile{cursor:pointer;align-content:space-between}
.mys-gs-tile:hover,.mys-gs-tile:focus-visible,.mys-character:hover{border-color:var(--mys-brand);background:var(--mys-soft)}
.mys-gs-tile strong,.mys-gs-number{font-size:22px;line-height:1.3;font-weight:650;font-variant-numeric:tabular-nums}
.mys-gs-tile:first-child{background:var(--mys-soft)}
.mys-gs-bar{display:block;background:var(--mys-line);height:4px;border-radius:3px;overflow:hidden}
.mys-gs-bar i{display:block;height:100%;background:var(--mys-brand)}
.mys-gs .mys-roster-tools>*{max-width:100%;box-sizing:border-box}
.mys-roster-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.mys-roster-tools .mys-input{flex:1 1 135px;min-width:0;height:34px;font-size:13px}
.mys-roster-tools input.mys-input{flex-grow:2}
.mys-roster-grid{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,235px),1fr));gap:10px}
.mys-character{display:flex;align-items:center;gap:12px;min-width:0;padding:12px;border:1px solid var(--mys-line);border-radius:12px;background:var(--dsw-alias-bg-base)}
.mys-character[data-stars='5']{--mys-rarity:var(--dsw-alias-state-warn-primary)}
.mys-character .mys-avatar{width:56px;height:60px;border-radius:10px;color:var(--dsw-alias-label-primary);background:linear-gradient(145deg,color-mix(in srgb,var(--mys-rarity,var(--mys-brand)) 36%,transparent),var(--dsw-alias-bg-layer-2))}
.mys-character-info{display:grid;gap:4px;min-width:0;font-size:12px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.mys-character-info strong{font-size:14px;color:var(--dsw-alias-label-primary)}
.mys-character-info .mys-tag{margin-inline-start:6px}
.mys-page-section,.mys-overview,.mys-disclosure{
  background:var(--dsw-alias-bg-layer-1);border:1px solid var(--mys-line);border-radius:16px;
  padding:16px 20px;box-shadow:0 3px 12px color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent);
}
.mys-overview{padding-block:14px}
.mys-avatar{position:relative;overflow:hidden;width:40px;height:40px;border-radius:50%;flex:none;display:grid;place-items:center;font-size:17px;font-weight:600;background:var(--mys-soft);color:var(--mys-brand)}
.mys-avatar img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.mys-account-name{font-size:15px;font-weight:600;min-width:0}
.mys-account .mys-tag{border-radius:20px;padding:2px 9px;font-size:12px}
.mys-coins{display:flex;align-items:center;gap:6px;font-size:13px;font-variant-numeric:tabular-nums}
.mys-coins svg{flex:none;color:var(--dsw-alias-state-warn-primary)}
.mys-page-section,.mys-page-section .mys-settings-group{display:flex;flex-direction:column;gap:12px}
.mys-page-section h2,.mys-page-section h3{margin:0;font-size:15px;font-weight:600;line-height:22px}
.mys-page-section h2:before{content:'';display:inline-block;width:3px;height:14px;background:var(--mys-brand);border-radius:4px;margin-right:9px;vertical-align:-1px}
.mys-page-section .mys-card-head-text{flex-direction:row;flex-wrap:wrap;align-items:baseline;gap:4px 12px}
.mys-page-section .mys-card-desc,.mys-page-section .mys-row-desc{color:var(--dsw-alias-label-secondary)}
.mys-page-section .mys-row-title{font-size:14px;font-weight:500}
.mys-choices{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.mys-choices .mys-row{flex-wrap:nowrap;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:11px;cursor:pointer;transition:background .15s,border-color .15s}
.mys-choices .mys-row[data-community]{grid-column:1/-1}
.mys-choices .mys-row:has(:checked){background:var(--mys-soft);border-color:color-mix(in srgb,var(--mys-brand) 52%,var(--mys-line))}
.mys-choices .mys-row:hover:not(:has(:disabled)){border-color:var(--mys-brand)}
.mys-choices .mys-row:has(:disabled){cursor:default;opacity:.65}
.mys-choices .mys-row:has(:focus-visible),#mys-settings:focus-visible{outline:2px solid var(--mys-brand);outline-offset:2px}
.mys-choices input[type=checkbox]{accent-color:var(--mys-brand);width:17px;height:17px;cursor:inherit}
.mys-game-icon{flex:none;border-radius:50%;object-fit:cover}
.mys-choices [data-community] img{border-radius:10px}
.mys-schedule-inline{display:flex;align-items:center;gap:9px;font-size:13px}
.mys-schedule-inline label{cursor:pointer}
.mys-plan-grid{display:grid;grid-template-columns:minmax(330px,1.1fr) minmax(0,1fr);align-items:start;gap:18px}
.mys-plan-grid>.mys-row{align-items:flex-start;border-left:1px solid var(--mys-line);padding-left:18px}
.mys-plan-grid .mys-row-label{gap:6px}
.mys-plan-grid .mys-list{gap:6px}
.mys-plan-grid .mys-time{height:32px;font-size:13px;border-radius:8px;max-width:100%;font-variant-numeric:tabular-nums}
.mys-plan-grid .mys-btn-ghost:disabled{display:none}
.mys-plan-footer{padding-top:12px;border-top:1px solid var(--mys-line)}
.mys-plan-footer .mys-list{gap:4px;flex:1 1 180px}
.mys-plan-footer .mys-btn-primary{min-width:112px;border-radius:10px;position:relative;overflow:hidden}
.mys-plan-footer .mys-btn-primary[aria-busy=true]:after{content:'';position:absolute;inset:auto 0 0;height:3px;background:currentColor;animation:mys-running 1.4s ease-in-out infinite}
@keyframes mys-running{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
@media(prefers-reduced-motion:reduce){.mys-plan-footer .mys-btn-primary[aria-busy=true]:after{animation:none}}
.mys-record-head{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px}
.mys-record-meta{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.mys-log-snapshot{display:flex;flex-direction:column;gap:4px;padding-bottom:6px;border-bottom:1px solid var(--dsw-alias-border-l2)}
.mys-log-snapshot h4{margin:0;font-size:12px;font-weight:600;line-height:18px}
.mys-game-table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:12px;line-height:18px;text-align:left;overflow-wrap:anywhere}
.mys-game-table th,.mys-game-table td{padding:10px 8px;border-bottom:1px solid var(--mys-line);vertical-align:middle}
.mys-game-table thead{background:var(--dsw-alias-bg-layer-2)}
.mys-game-table .mys-game-icon{float:left;margin:2px 9px 2px 0;width:28px;height:28px}
.mys-game-table span.mys-status{display:inline-block;border-radius:8px;padding:2px 7px;background:color-mix(in srgb,currentColor 9%,transparent);font-weight:500}
.mys-game-table .mys-empty{text-align:center;padding:16px}
.mys-game-table thead th{font-weight:400;color:var(--dsw-alias-label-secondary)}
.mys-game-table thead th:first-child{width:40%}
.mys-game-table thead th:nth-child(2){width:25%}
.mys-game-table tbody th{font-weight:500}
.mys-game-table tbody tr:last-child>*{border-bottom:0}
.mys-game-meta{display:block;font-weight:400;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.mys-status{color:var(--dsw-alias-label-secondary)}
.mys-status[data-outcome=signed],.mys-status[data-outcome=already],.mys-status[data-outcome=success],.mys-status[data-outcome=cached-success]{color:var(--dsw-alias-state-success-primary)}
.mys-status[data-outcome=captcha],.mys-status[data-outcome=unknown],.mys-status[data-outcome=auth-unavailable],.mys-status[data-outcome=first-bind],.mys-status[data-outcome=not-bound]{color:var(--dsw-alias-state-warn-label)}
.mys-status[data-outcome=expired],.mys-status[data-outcome=error]{color:var(--dsw-alias-state-error-primary)}
.mys-disclosure{padding-block:0}
.mys-disclosure>summary{padding:14px 0;cursor:pointer;font-size:14px;font-weight:500;line-height:20px}
.mys-disclosure>summary::marker{color:var(--dsw-alias-label-secondary)}
.mys-disclosure>.mys-grid{padding:4px 0 16px}
.mys-disclosure>summary:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary));outline-offset:2px}
.mys-disclosure-body{display:flex;flex-direction:column;gap:16px;padding:4px 0 16px}
@container mys (max-width:710px){
  .mys-choices{grid-template-columns:repeat(2,minmax(0,1fr))}
  .mys-plan-grid{grid-template-columns:minmax(0,1fr);gap:14px}
  .mys-plan-grid>.mys-row{padding-left:0;border-left:none}
}
@container mys (max-width:490px){
  .mys-page-section,.mys-overview,.mys-disclosure{padding-inline:12px;border-radius:12px}
  .mys-choices{grid-template-columns:minmax(0,1fr);gap:7px}
  .mys-choices .mys-row{padding:8px 10px}
  .mys-plan-footer .mys-btn-primary{flex-grow:1}
  .mys-game-table th,.mys-game-table td{padding:8px 3px}
  .mys-game-table .mys-game-icon{float:none;display:block;margin:0 0 5px;width:24px;height:24px}
  .mys-game-table span.mys-status{padding-inline:4px}
  .mys-game-table thead th:first-child{width:34%}
}
.mys-badge{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:55;display:flex;align-items:center;gap:8px;max-width:min(560px,calc(100vw - 32px));box-sizing:border-box;padding:6px 10px;border-radius:999px;font-size:12px;line-height:18px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-state-error-primary);border:1px solid var(--dsw-alias-state-error-secondary);pointer-events:auto}
.mys-badge[data-tone=warn]{color:var(--dsw-alias-state-warn-label);border-color:var(--dsw-alias-state-warn-secondary)}
.mys-badge-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mys-badge-close{flex:none;border:none;background:transparent;color:inherit;font:inherit;cursor:pointer;opacity:.8;padding:0 2px}
.mys-badge-close:hover{opacity:1}
`

    const zh = {
      smsTitle: "短信登录米游社",
      smsHint: "仅支持中国大陆 +86 手机号。点击发送后才会请求短信；如遇风控，请在下方亲自完成官方验证。不会自动重发。",
      smsPhone: "手机号（+86）",
      smsCode: "6 位短信验证码",
      smsSend: "发送验证码",
      smsResend: "重新发送",
      smsSubmit: "验证并登录",
      smsCancel: "取消",
      smsBusy: "正在处理，请稍候…",
      smsBadPhone: "请输入有效的 11 位大陆手机号。",
      smsBadCode: "请输入 6 位短信验证码。",
      smsWrongCode: "验证码不正确或已失效，请重新输入。",
      smsFailed: "请求未完成。请检查状态后重试；若发送结果不明，请先等待短信，不会自动重发。",
      smsCooldown: "请等待倒计时结束后再发送。",
      smsRateLimited: "请求过于频繁，请稍后重新登录。",
      smsOfficialAction: "账号需要官方实名、身份验证或恢复操作。请前往米游社官方客户端处理，再重新登录；插件无法代办。",
      smsGameValidation: "新登录未保存：游戏凭据只读校验失败。已有登录未被替换，请取消后核对账号并重试。",
      smsCommunityValidation: "新登录未保存：已启用社区的凭据只读校验失败。已有登录未被替换，请取消后核对账号与社区设置。",
      smsOutcomeUnknown: "请求可能已经送达，但结果未确认。不会自动重试；请先等待短信或到官方客户端核对，不要立即重复发送。",
      smsStage: "失败阶段", smsRetcode: "官方返回码",
      smsStage_sms: "发送短信", smsStage_login: "短信登录", smsStage_ltoken: "换取 LToken", smsStage_cookie: "换取 Cookie 凭据",
      smsRejected: "官方接口明确拒绝了本次请求。不会自动重试；请取消后检查账号状态，必要时前往官方客户端处理。",
      smsInvalidResponse: "官方响应格式不符合预期，本次未保存新登录。请取消后检查官方服务状态。",
      smsNetwork: "未能完成官方接口的只读请求，本次未保存新登录。请检查网络后重试。",
      smsExpired: "本轮登录已过期，请取消后重新登录。",
      smsCountdown: "{seconds} 秒后可重新发送",
      smsCodeSent: "官方已确认发送。请查看手机短信。",
      smsSendPending: "等待官方确认。请勿重复发送。",
      smsSendChallenge: "需要人工验证。请在下方完成验证。",
      smsSendChallengeUnavailable: "需要人工验证，但验证框未加载。请取消后重新登录。",
      smsSendUnknown: "结果未确认。请先查看短信，不要立即重发。",
      smsSendRejected: "本次发送请求未获受理。",
      smsVerification: "官方人工验证",
      smsWidgetLoading: "正在加载官方验证…",
      smsWidgetStart: "开始人工验证", smsWidgetOpening: "正在打开官方验证…",
      smsWidgetOpenFailed: "官方验证界面未能打开。请取消后重新登录；不会自动重发短信。",
      smsWidgetFailed: "人工验证未完成或加载失败。请取消后重新登录；不会自动发送短信。",
      smsSuccess: "登录成功，凭据已完成只读校验。",
      smsSuccessWarning: "游戏凭据校验通过；社区只读校验未通过，请查看社区状态。",
      communityItem: '大别野',
      communityNoToken: "社区凭据不完整，请重新短信登录；不影响游戏登录。",
      communityMissingMid: "V2 社区凭据缺少必要信息，请重新短信登录；不影响游戏登录。",
      communityPartial: "上次大别野签到未完成",
      communityAccepted: "积分到账未独立验证。",
      communityNoResult: "尚无社区签到记录",
      communityRisk: "需要人工验证：请在米游社 App 手动处理后再决定是否重试。",
      communityVerifyTitle: '大别野签到需要人工验证',
      communityVerifyHint: '请亲自完成极验（最多两分钟），通过后继续本轮签到。',
      communityVerifyChecking: '正在核验并继续本轮签到…',
      communityVerifyCancelled: '本轮验证已取消，未继续签到。',
      communityVerifyExpired: '本轮验证已过期，未继续签到。',
      communityVerifyInvalidated: '签到设置已变更，本轮验证已作废。',
      communityVerifyRejected: '本轮验证未通过，请在米游社 App 处理。',
      communityVerifyBadge: `大别野需要人工验证，请打开侧栏「${APP_NAME}」。`,
      communityVerifyCancel: '取消验证',
      communityVerifyReload: '重新加载验证',
      communityVerifyWidgetFailed: '未能打开验证。可重新加载，或到米游社 App 处理。',
      communityVerifySubmitting: '正在提交，请查看下方签到结果。',
      communityVerifyRequestFailed: '未能确认验证操作，请查看签到结果，不要重复提交。',
      communityBalanceRisk: "查询米游币余额时需要人工验证，请在米游社 App 处理。",
      communityUnknown: "结果不明：请先在米游社 App 核对，不要盲目重复请求。",
      communityRunActive: '任务进行中',
      communityPending: '大别野签到结果尚未确认。重试前请先在米游社 App 核对。',
      communityBalanceFail: "积分查询失败；不代表大别野签到失败。",
      communityHistorical: "历史积分快照",
      communityCurrent: "今日查询快照",
      communityBalance: "米游币余额",
      communityReceived: "快照当日已获取",
      communityRemaining: "快照当日剩余",
      communitySnapshotAt: "查询时间",
      communityNoBalance: "尚无积分查询快照",
      communityOutcomeSuccess: "接口已接受",
      communityOutcomeCached: "本机已记录今日接口接受",
      communityOutcomeCaptcha: "待人工验证",
      communityOutcomeUnknown: "结果不明",
      communityOutcomeAuth: "社区凭据不可用",
      communityOutcomeExpired: "社区凭据已失效，请重新短信登录",
      communityOutcomeError: "失败",
      communityOutcomeSkipped: "未执行",
      outcomeSkipped: "未执行",
      nav: '米游社',
      title: APP_NAME,
      intro: '在同一处选择游戏与大别野签到项目，手动和定时按已保存的项目执行。登录凭据只保存在本机。',
      account: '账号',
      accountDetails: '账号详情与诊断',
      sendDiag: '最近一次发送诊断', sendDiagEmpty: '尚未记录发送尝试。',
      diag_start: '创建登录流程', diag_send: '发送短信', diag_notSent: '未提交发送', diag_confirmed: '官方已确认发送',
      diag_challenge: '需要人工验证', diag_rejected: '请求未获受理', diag_unknown: '发送结果未确认', diagPoll: '查询发送状态失败',
      planTitle: '签到计划',
      startTime: '窗口 {index} 开始时间', endTime: '窗口 {index} 结束时间',
      showTargets: '查看签到项目',
      showAccount: '查看当前账号',
      scheduleLogin: '待登录',
      scheduleNoTargets: '未安排：未选项目',
      scheduleUnplanned: '未安排',
      gameRecordSummary: '{done}/{total} 项完成',
      accountDesc: '使用大陆 +86 手机号短信登录。凭据仅保存于本机；SToken 失效后仍需重新登录。',
      login: '短信登录',
      relogin: '重新登录',
      refresh: '续期凭据',
      refreshing: '续期中…',
      noStoken: '当前凭据不含 SToken，无法自动续期。',
      noStokenHint: '请重新短信登录获取完整凭据；无法保证长期免登录。',
      upgradeLogin: '短信登录获取 SToken',
      deleteLogin: '删除登录',
      deleteConfirm: '再次点击确认删除',
      loginDeleted: '登录数据已删除',
      logout: '退出登录',
      stateAnonymous: '未登录',
      stateActive: '已登录',
      stateExpired: '登录已失效',
      uid: '米游社 UID',
      loginAt: '登录于',
      lastRefresh: '最近续期',
      never: '从未',
      auto: '自动签到',
      enabled: '启用自动签到',
      windows: '时间窗口',
      windowsDesc: '每天随机执行一次。结束时间不晚于开始时，会自动调整为开始后 1 分钟。',
      addWindow: '添加窗口',
      remove: '删除',
      runWhenMissed: '错过窗口后补跑',
      runWhenMissedDesc: '启动时若已错过窗口且当天未签到，几分钟内自动补签。',
      nextRun: '下次执行',
      noPlan: '未安排（自动签到未启用）',
      timezone: '时区',
      notQueried: '尚未读取角色',
      noRole: '无角色',
      bound: '已绑定',
      incompatibleHost: '签到宿主端不兼容。请确认宿主与面板为同一版本，再重新加载页面。',
      accountChanged: '登录账号或会话已变更。请核对当前账号，再次点击「立即签到」。未自动重试。',
      saveConflict: '其他面板修改了设置，未保存的更改已放弃。请核对已保存设置，按需重新应用。',
      saveFeedback: '签到设置保存状态',
      useSaved: '使用已保存设置',
      recordNote: '游戏与大别野分别记录，不一定来自同一轮签到。',
      recordHistorical: '历史记录',
      coinHeading: '账号米游币快照',
      projects: '签到项目',
      projectsDesc: '勾选后自动保存，手动和定时签到共用。',
      dabieye: '大别野（米游币）',
      dabieyeDesc: '默认关闭；仅签到，不看帖、点赞或分享。',
      runLoading: '正在加载已保存的签到项目…',
      runOffline: '无法连接插件宿主端；恢复连接后才能签到。',
      runBusy: '签到正在进行，请稍候。',
      runLogin: '请先短信登录。',
      noTargets: '请至少选中一个签到项目。',
      staleTargets: '签到项目刚刚变更。请查看更新后的签到项目，确认后再次点击「立即签到」。',
      targetsChanged: '已保存的签到项目已变更。请查看最新设置，再决定是否签到。未自动重试。',
      runFailed: '签到请求未确认完成。请查看结果，不要立即重复签到。',
      runNow: '立即签到',
      running: '签到中…',
      verify: '检测接口与登录',
      verifying: '检测中…',
      result: '最近一次结果',
      resultDesc: '按游戏列出本次签到结果。',
      colTime: '时间',
      colGame: '游戏',
      colResult: '结果',
      colDetail: '说明',
      noResult: '尚无游戏签到记录。',
      advanced: '高级设置',
      gap: '游戏间隔（秒）',
      gapMin: '最小',
      gapMax: '最大',
      appVersion: '客户端版本',
      appVersionDesc: '与签名 salt 必须匹配；米哈游更新客户端后可能需要同步修改。',
      salt: '签名 salt',
      retry: '失败重试',
      retryAttempts: '重试次数',
      retryDelay: '重试间隔（秒）',
      logs: '运行日志',
      logsEmpty: '暂无日志。',
      saveOk: '已保存',
      saveFail: '未能确认设置已保存，未保存的编辑已放弃。请核对宿主设置，再重新应用或选择使用已保存设置。',
      saveFailed: '保存失败：{message}',
      loadFailed: '无法连接插件宿主端：{message}',
      hostMissing: '插件宿主端未加载。请重新加载页面；若仍无效，重启 DSH。',
      bannerExpired: '登录状态已失效，自动签到无法继续。',
      bannerCaptcha: '签到因人工验证停止。请在米游社 App 手动完成验证，再决定是否重试。',
      bannerRun: '最近一次签到失败。',
      verifyOk: '接口可用，登录有效（{ms}ms）',
      verifyAnon: '尚未登录，无法检测登录状态。',
      verifyFail: '网络不可达：{message}',
      verifyInvalid: '接口可用，但登录无效：{message}',
      verifyUnavailable: '未能确认接口或登录状态，请稍后再检测。',
      riskTitle: '降低被风控的建议',
      riskList: '1) 每天只签一次，不要频繁手动补签。2) 保持固定的 device_id：本插件首次运行后不再更改，请不要删除状态文件。3) 不要在同一台机器上用同一个 DSH 反复登录多个账号。4) 触发验证码时先在米游社 App 内手动完成，不要连续重试。5) 网络出口尽量稳定，避免频繁更换 IP 或代理。',
      outcomeSigned: '成功',
      outcomeAlready: '今日已签到',
      outcomeNoRole: '无角色',
      outcomeCaptcha: '需验证',
      outcomeExpired: '登录失效',
      outcomeNotBound: '未绑定',
      outcomeError: '失败',
      reasonWindow: '窗口内随机',
      reasonInside: '当前窗口内',
      reasonMissed: '错过窗口，补跑',
      reasonDoneToday: '今日已完成，等待明天',
      reasonPassed: '今日窗口已过',
      enabledOn: '开',
      enabledOff: '关',
      save: '保存',
      saving: '保存中…',
      lastRun: '上次执行',
      gamesCount: '{count} 个游戏',
      badgeExpired: '米游社：登录已失效，签到已停止',
      badgeCaptcha: '米游社：需要人机验证，今日签到已停止',
      badgeRun: '米游社：自动签到失败',
      badgeDismiss: '忽略本次提示',
      badgeOpen: `在左侧栏「${APP_NAME}」中处理`,
      panel: APP_NAME,
      taskPanelTitle: APP_NAME,
      checkinTab: '每日签到', rosterTab: '原神', rosterSync: '同步角色', rosterBusy: '同步中…',
      gsUpdate: '更新角色', gsUpdateDetails: '更新详情', gsLocal: '本地记录', gsRestore: '正在读取本地角色记录…',
      gsUnsaved: '本次更新未保存，刷新或重启后将丢失。请检查本地档案、磁盘空间和目录权限。',
      gsRefreshHint: '查看无需重新同步。要更新详情，请先点击「更新角色」。', gsStorage: '无法读写本地角色记录，请检查文件和目录权限。',
      gsRound: '本轮已读取 {n} / {total}，尚未保存', gsSaving: '正在保存详情…', gsRetained: '本轮详情不完整，已保留上次保存的装备。',
      gsRemaining: '已退出登录，但本地角色和装备记录清理失败。请检查目录权限。',
      gsOverview: '概览', gsCharacters: '角色', gsWeapons: '武器', gsArtifacts: '圣遗物', gsWishes: '祈愿',
      gsAdventure: '冒险等级 {level}', gsElements: '元素分布', gsLevels: '等级分布', gsOwned: '已拥有角色', gsFive: '五星角色', gsFour: '四星角色',
      gsRarity: '按星级筛选', gsAllStars: '全部星级', gsLevel: '按等级筛选', gsAllLevels: '全部等级', gsSort: '角色排序',
      gsOrder: '默认顺序', gsByLevel: '等级优先', gsByStar: '星级优先', gsByFriend: '好感优先', gsStep: '首次同步角色后，点击「更新详情」读取天赋和装备。保存后重启可直接查看。',
      gsCommunity: '大别野签到等待人工验证，请切回「每日签到」。',
      gsNoMatch: '没有匹配的记录，请调整筛选条件。', gsUnreported: '接口未提供 {n} 名角色的相关数据。', gsNoGear: '未装备',
      gsVerifyTitle: '原神详情同步需要人工验证', gsVerifyDetail: '请亲自完成验证。通过后仅恢复本批详情；后续批次需点击「继续同步」。',
      gsSync: '同步详情', gsContinue: '继续同步', gsStop: '停止', gsStopped: '已停止。若要重新读取详情，请先同步角色。', gsStale: '列表已更新或过期，请先重新同步角色。',
      gsProgress: '详情 {n} / {total}', gsPrevious: '上次详情', gsPartial: '详情不完整，仅展示已读到的装备。', gsEditing: '正在同步详情…', gsMissing: '接口未提供',
      gsGearHint: '仅统计已同步角色的已装备物品，不含背包。', gsGearEmpty: '已读取的详情中没有这类装备。', gsDetailHint: '点击「更新详情」读取天赋和已装备物品。',
      gsBack: '返回列表', gsTalent: '天赋 · 普攻 / 战技 / 爆发', gsOwner: '装备者：{name}', gsRefine: '精炼 {n}', gsType: '武器类型', gsWeaponQuery: '搜索武器',
      gsSet: '套装', gsSlot: '部位', gsMain: '主属性', gsAny: '全部', gsUnknown: '未知',
      gsPos1: '生之花', gsPos2: '死之羽', gsPos3: '时之沙', gsPos4: '空之杯', gsPos5: '理之冠',
      gsType1: '单手剑', gsType10: '法器', gsType11: '双手剑', gsType12: '弓', gsType13: '长柄武器',
      wishLocal: '本地祈愿档案', wishFile: '选择 UIGF v4.0–4.2 文件', wishHelp: '仅导入当前 UID，最多 10 MiB。记录保存在本机，退出登录会清除。',
      wishChoose: '选择本地档案', wishFirst: '可直接查看本地档案。首次导入或更新前，请先同步对应区服的角色。', wishEmpty: '此区服暂无导入记录。',
      wishInvalid: '请检查 UIGF 版本、记录格式及当前 UID。', wishSize: '文件不能超过 10 MiB。', wishLimit: '本机祈愿归档超过 32 MiB，未保存。',
      wishPreview: '新增 {added} · 重复 {duplicates} · 冲突 {conflicts}。冲突保留原记录。', wishConfirm: '确认导入', wishCancel: '取消', wishSaved: '祈愿记录已保存。',
      wishStorage: '无法读写本地祈愿档案，请检查文件权限与空间。', wishExpired: '预览已失效，请重新选择文件。', wishClear: '清除此区服', wishSure: '确认清除', wishErased: '已清除此区服的祈愿记录。',
      wishWarn: '删除登录也会清除此账号所有区服的本地角色、装备及祈愿记录。', wishRemaining: '已退出登录，但本地祈愿档案清理失败。请检查目录权限。',
      wishScope: '仅统计导入记录 · UTC+8', wishUnknown: '有 {n} 条记录缺少星级，星级统计不完整。', wishLatest: '最近五星', wishTotal: '总抽数', wishPool: '祈愿类型',
      wish100: '新手祈愿', wish200: '常驻祈愿', wish301: '角色活动祈愿', wish302: '武器活动祈愿', wish500: '集录祈愿', wishPrev: '上一页', wishNext: '下一页', wishLoading: '正在读取本地档案…',
      rosterIntro: '手动读取当前账号的原神角色，不会触发签到。', rosterLogin: '请先登录米游社，再同步原神角色。',
      rosterServer: '原神区服', rosterChoose: '请选择区服', rosterSearch: '搜索角色', rosterFilter: '按元素筛选', rosterAll: '全部元素',
      rosterCount: '{shown} / {total} 名角色', rosterTime: '上次同步：{at}', rosterNothing: '没有匹配的角色，请调整筛选条件。', rosterEmpty: '米游社没有返回角色。',
      rosterStars: '{n}★', rosterCons: '{n} 命', rosterFriend: '好感 {n}',
      rosterPyro: '火', rosterHydro: '水', rosterAnemo: '风', rosterElectro: '雷', rosterDendro: '草', rosterCryo: '冰', rosterGeo: '岩',
      rosterVerify: '米游社需要安全验证。请在米游社 App 查看原神战绩并完成验证，再手动同步。',
      rosterBindingVerify: '查询绑定区服时需要安全验证。请在米游社 App 确认账号状态后再同步。',
      rosterVerifyTitle: '原神角色同步需要人工验证',
      rosterVerifyHint: '请在两分钟内完成下方官方验证，通过后会自动继续本次同步。',
      rosterChecking: '正在核验并同步角色…', rosterCancelled: '已取消验证，未继续同步。',
      rosterTimeout: '等待人工验证已超过两分钟，验证已过期。请重新同步角色。', rosterRejected: '米游社战绩验证未通过，请稍后再试。',
      rosterProof: '验证控件返回的结果不完整，未提交。请重新同步角色。',
      rosterExtra: '米游社要求额外验证，请在米游社 App 查看原神战绩。',
      rosterVerifyHttp: '米游社验证服务响应异常，请稍后再试。',
      rosterVerifyResponse: '无法识别米游社验证服务的响应格式。',
      rosterTicket: '米游社未返回可用的战绩验证凭证，已停止同步。',
      rosterSubmitLate: '提交到插件时验证已过期，请重新同步角色。',
      rosterMissing: '插件找不到这次验证，请重新同步角色。',
      rosterReplaced: '新的同步已替换这次验证，请在最新的验证窗口操作。',
      rosterUsed: '本次验证已提交，未重复发送。请查看同步结果。',
      rosterUnavailable: '无法获取原神战绩验证，请稍后重试或在米游社 App 中查看战绩。',
      rosterExpired: '米游社登录已失效，请重新登录后同步。', rosterNoRole: '当前账号未绑定国服原神。',
      rosterChanged: '账号或区服已变更，请核对后重新同步。', rosterPrivate: '战绩不可见，请在米游社检查原神战绩权限。',
      rosterWait: '正在签到或同步，请稍后再试。', rosterFailed: '无法读取角色列表，请稍后重试。', rosterNetwork: '网络请求失败，请检查连接后重试。',
      taskName: '每日签到',
      taskFrequency: '运行频率',
      taskRandom: '（窗口内随机）',
      taskNextRun: '下次运行',
      taskLastRun: '最近游戏签到',
      taskPause: '暂停',
      taskResume: '启用',
      taskRunHistory: '运行记录',
      taskNoHistory: '还没有运行记录。',
      taskStateActive: '已启用',
      taskStatePaused: '已暂停',
      taskStateAnonymous: '未登录',
      taskStateExpired: '登录已失效',
      taskResumed: '已启用自动签到',
      taskPaused: '已暂停自动签到',
      runTitle: '最近签到',
      runGameSummary: '游戏：{summary}',
      colTarget: '签到项目',
      colRewardOrNote: '奖励 / 说明',
      runSigned: '该记录签到成功',
      runAccounts: '个账号',
      runAuto: '是否自动签到',
      runAt: '签到时间',
      runDone: '已完成',
      runPartial: '未完成',
      runAccountUnit: '个账号',
      colStatus: '签到状态',
      colReward: '签到奖励',
      colTotal: '累计签到',
      runFooterDone: '该游戏记录中的项目已完成。',
      runFooterPartial: '该游戏记录并未全部完成，请查看各项目结果。',
      yes: '是',
      no: '否',
      outcomeFirstBind: '待手动签到',
    }

    const en = {
      smsTitle: "Sign in to miHoYo by SMS",
      smsHint: "Mainland China +86 numbers only. SMS is requested only when you press Send. Complete any official verification below yourself. No automatic resend.",
      smsPhone: "Mobile number (+86)",
      smsCode: "6-digit SMS code",
      smsSend: "Send code",
      smsResend: "Resend code",
      smsSubmit: "Verify and sign in",
      smsCancel: "Cancel",
      smsBusy: "Processing…",
      smsBadPhone: "Enter a valid 11-digit mainland China mobile number.",
      smsBadCode: "Enter the 6-digit SMS code.",
      smsWrongCode: "The code is incorrect or expired. Please enter it again.",
      smsFailed: "The request did not complete. Check the state before retrying. If delivery is uncertain, wait for the SMS; it is never resent automatically.",
      smsCooldown: "Wait for the countdown before sending again.",
      smsRateLimited: "Too many requests. Please sign in again later.",
      smsOfficialAction: "Official identity verification or account recovery is required. Use the official app, then start again; this plugin cannot perform it for you.",
      smsGameValidation: "New login not saved: read-only game credential validation failed. Existing login unchanged. Cancel, check the account and try again.",
      smsCommunityValidation: "New login not saved: required community credential validation failed. Existing login unchanged. Cancel and check the account and community settings.",
      smsOutcomeUnknown: "The request may have arrived, but its result is unknown. No automatic retry. Wait for the SMS or check the official app; do not immediately send again.",
      smsStage: "Failed step", smsRetcode: "Official return code",
      smsStage_sms: "Send SMS", smsStage_login: "SMS login", smsStage_ltoken: "Exchange LToken", smsStage_cookie: "Exchange cookie credentials",
      smsRejected: "The official API rejected this request. No automatic retry. Cancel and check the account in the official app if needed.",
      smsInvalidResponse: "Unexpected official response. New login not saved. Cancel and check the official service status.",
      smsNetwork: "The official read-only request could not complete. New login not saved. Check your network before retrying.",
      smsExpired: "This login expired. Cancel and start again.",
      smsCountdown: "Resend available in {seconds}s",
      smsCodeSent: "The service confirmed sending the SMS. Check your phone.",
      smsSendPending: "Waiting for confirmation. Do not resend yet.",
      smsSendChallenge: "Human verification required. Complete the verification below.",
      smsSendChallengeUnavailable: "Human verification required, but the widget is unavailable. Cancel and start again.",
      smsSendUnknown: "Sending is unconfirmed. Check your messages before resending.",
      smsSendRejected: "This send request was not accepted.",
      smsVerification: "Official manual verification",
      smsWidgetLoading: "Loading official verification…",
      smsWidgetStart: "Start verification", smsWidgetOpening: "Opening official verification…",
      smsWidgetOpenFailed: "The verification panel could not open. Cancel and sign in again. No SMS will be resent automatically.",
      smsWidgetFailed: "Verification was not completed or could not load. Cancel and sign in again. No SMS was sent automatically.",
      smsSuccess: "Signed in; read-only credential checks passed.",
      smsSuccessWarning: "Game credentials verified; the community check did not pass. See community status.",
      communityItem: 'Dabieye',
      communityNoToken: "Community credentials are incomplete. Sign in again by SMS; game login is unaffected.",
      communityMissingMid: "Required V2 community credentials are missing. Sign in again by SMS; game login is unaffected.",
      communityPartial: "Dabieye check-in did not complete",
      communityAccepted: "Coin credit has not been independently verified.",
      communityNoResult: "No community check-in record yet",
      communityRisk: "Manual verification is required. Complete it in the Miyoushe App before deciding whether to retry.",
      communityVerifyTitle: 'Dabieye check-in needs manual verification',
      communityVerifyHint: 'Complete Geetest yourself to continue this check-in. You have up to two minutes.',
      communityVerifyChecking: 'Verifying and continuing this check-in…',
      communityVerifyCancelled: 'Verification was canceled. Check-in did not resume.',
      communityVerifyExpired: 'Verification expired. Check-in did not resume.',
      communityVerifyInvalidated: 'Settings changed. This verification is no longer valid.',
      communityVerifyRejected: 'Verification was not accepted. Use the Miyoushe App.',
      communityVerifyBadge: `Dabieye needs manual verification. Open ${APP_NAME} in the sidebar.`,
      communityVerifyCancel: 'Cancel verification',
      communityVerifyReload: 'Reload verification',
      communityVerifyWidgetFailed: 'Could not open verification. Reload it or use the Miyoushe App.',
      communityVerifySubmitting: 'Submitting. Check the result below.',
      communityVerifyRequestFailed: 'Could not confirm the verification action. Check the result before trying again.',
      communityBalanceRisk: "Viewing the coin balance requires manual verification in the Miyoushe App.",
      communityUnknown: "Unknown result. Check in the Miyoushe App before retrying; do not blindly resend.",
      communityRunActive: 'Run in progress',
      communityPending: 'Dabieye check-in is unconfirmed. Check the Miyoushe App before retrying.',
      communityBalanceFail: "Coin query failed; community check-in may still have succeeded.",
      communityHistorical: "Historical coin snapshot",
      communityCurrent: "Snapshot queried today",
      communityBalance: "Coin balance",
      communityReceived: "Received on snapshot day",
      communityRemaining: "Remaining on snapshot day",
      communitySnapshotAt: "Queried at",
      communityNoBalance: "No coin snapshot yet",
      communityOutcomeSuccess: "Request accepted",
      communityOutcomeCached: "Acceptance recorded locally today",
      communityOutcomeCaptcha: "Manual verification required",
      communityOutcomeUnknown: "Unknown result",
      communityOutcomeAuth: "Community credentials unavailable",
      communityOutcomeExpired: "Community credentials expired; sign in again by SMS",
      communityOutcomeError: "Failed",
      communityOutcomeSkipped: "Not executed",
      outcomeSkipped: "Not executed",
      nav: 'miHoYo',
      title: APP_NAME,
      intro: 'Choose games and Dabieye in one place. Manual and scheduled check-ins use your saved selection. Credentials stay on this device.',
      account: 'Account',
      accountDetails: 'Account details and diagnostics',
      sendDiag: 'Latest SMS send diagnostic', sendDiagEmpty: 'No send attempt recorded yet.',
      diag_start: 'Create login flow', diag_send: 'Send SMS', diag_notSent: 'Send not submitted', diag_confirmed: 'Service confirmed sending',
      diag_challenge: 'Human verification required', diag_rejected: 'Request not accepted', diag_unknown: 'Send outcome unknown', diagPoll: 'Send status query failed',
      planTitle: 'Check-in plan',
      startTime: 'Window {index} start', endTime: 'Window {index} end',
      showTargets: 'View check-in targets',
      showAccount: 'View current account',
      scheduleLogin: 'Sign-in required',
      scheduleNoTargets: 'Not scheduled: no targets selected',
      scheduleUnplanned: 'Not scheduled',
      gameRecordSummary: '{done}/{total} completed',
      accountDesc: 'Sign in with a mainland China +86 mobile number. Credentials stay on this device; an expired SToken requires signing in again.',
      login: 'Sign in by SMS',
      relogin: 'Sign in again',
      refresh: 'Refresh credentials',
      refreshing: 'Refreshing…',
      noStoken: 'This credential has no SToken, so it cannot be renewed automatically.',
      noStokenHint: 'Sign in again by SMS to obtain complete credentials. Permanent login is not guaranteed.',
      upgradeLogin: 'Sign in by SMS for SToken',
      deleteLogin: 'Delete login',
      deleteConfirm: 'Click again to delete',
      loginDeleted: 'Login data deleted',
      logout: 'Sign out',
      stateAnonymous: 'Not signed in',
      stateActive: 'Signed in',
      stateExpired: 'Session expired',
      uid: 'miHoYo UID',
      loginAt: 'Signed in',
      lastRefresh: 'Last refresh',
      never: 'never',
      auto: 'Automatic check-in',
      enabled: 'Enable automatic check-in',
      windows: 'Time windows',
      windowsDesc: 'Runs once daily at random. An end time at or before the start adjusts to 1 minute after it.',
      addWindow: 'Add window',
      remove: 'Remove',
      runWhenMissed: 'Catch up when missed',
      runWhenMissedDesc: 'If DSH starts after the window and nothing ran today, run once a few minutes later.',
      nextRun: 'Next run',
      noPlan: 'Not scheduled (automatic check-in is off)',
      timezone: 'Time zone',
      notQueried: 'Roles not read yet',
      noRole: 'No character',
      bound: 'Bound',
      incompatibleHost: 'Incompatible check-in host. Make sure the panel and host are the same version, then reload the page.',
      accountChanged: 'The account or session changed. Review the current account and click Check in now again. No retry was sent.',
      saveConflict: 'Settings changed in another panel. Your unsaved edits were discarded. Review the saved settings and reapply your edits if needed.',
      saveFeedback: 'Check-in settings save status',
      useSaved: 'Use saved settings',
      recordNote: 'Games and Dabieye are recorded independently and may not be from the same run.',
      recordHistorical: 'Historical record',
      coinHeading: 'Account coin snapshot',
      projects: 'Check-in targets',
      projectsDesc: 'Selections auto-save for both manual and scheduled check-ins.',
      dabieye: 'Dabieye (coins)',
      dabieyeDesc: 'Off by default. Check-in only: no reading, liking or sharing posts.',
      runLoading: 'Loading saved check-in targets…',
      runOffline: 'Cannot reach the plugin host. Reconnect before checking in.',
      runBusy: 'A check-in is in progress. Please wait.',
      runLogin: 'Sign in by SMS first.',
      noTargets: 'Select at least one check-in target.',
      staleTargets: 'The targets just changed. Review the updated selection, then click Check in now again.',
      targetsChanged: 'The saved targets changed. Review the latest settings before checking in. The request was not retried.',
      runFailed: 'The check-in request did not confirm completion. Review the results before trying again.',
      runNow: 'Check in now',
      running: 'Checking in…',
      verify: 'Test connection and session',
      verifying: 'Testing…',
      result: 'Last result',
      resultDesc: 'Per-game outcome of the last run.',
      colTime: 'Time',
      colGame: 'Game',
      colResult: 'Result',
      colDetail: 'Detail',
      noResult: 'No game check-in record yet.',
      advanced: 'Advanced',
      gap: 'Gap between games (s)',
      gapMin: 'min',
      gapMax: 'max',
      appVersion: 'Client version',
      appVersionDesc: 'Must match the signature salt. Update after a client release.',
      salt: 'Signature salt',
      retry: 'Retry',
      retryAttempts: 'Attempts',
      retryDelay: 'Delay (s)',
      logs: 'Run log',
      logsEmpty: 'No log entries yet.',
      saveOk: 'Saved',
      saveFail: 'The save could not be confirmed. Your draft was discarded. Review the host settings and reapply your edits or use the saved settings.',
      saveFailed: 'Save failed: {message}',
      loadFailed: 'Cannot reach the plugin host: {message}',
      hostMissing: 'The plugin host is not loaded. Reload the page, and restart DSH if this persists.',
      bannerExpired: 'The session expired; automatic check-in cannot continue.',
      bannerCaptcha: 'Check-in stopped for human verification. Complete it manually in the Miyoushe App before deciding whether to retry.',
      bannerRun: 'The last check-in failed.',
      verifyOk: 'API reachable, session valid ({ms}ms)',
      verifyAnon: 'Not signed in; nothing to verify.',
      verifyFail: 'Network unreachable: {message}',
      verifyInvalid: 'API reachable but the session is invalid: {message}',
      verifyUnavailable: 'Could not confirm the connection or session. Check again later.',
      riskTitle: 'Lowering risk-control flags',
      riskList: '1) One run per day; avoid repeated manual retries. 2) Keep the device id stable: it never changes after first use, so do not delete the state file. 3) Do not sign several accounts in from the same device. 4) When a captcha appears, clear it in the miHoYo app instead of retrying. 5) Keep the network egress stable; avoid hopping IPs or proxies.',
      outcomeSigned: 'Signed',
      outcomeAlready: 'Already signed',
      outcomeNoRole: 'No character',
      outcomeCaptcha: 'Needs verification',
      outcomeExpired: 'Session expired',
      outcomeNotBound: 'Not bound',
      outcomeError: 'Failed',
      reasonWindow: 'random in window',
      reasonInside: 'inside window',
      reasonMissed: 'catch-up run',
      reasonDoneToday: 'done today, waiting for tomorrow',
      reasonPassed: 'window passed',
      enabledOn: 'on',
      enabledOff: 'off',
      save: 'Save',
      saving: 'Saving…',
      lastRun: 'Last run',
      gamesCount: '{count} games',
      badgeExpired: 'miHoYo: session expired — check-in stopped',
      badgeCaptcha: 'miHoYo: human verification required',
      badgeRun: 'miHoYo: automatic check-in failed',
      badgeDismiss: 'Dismiss this notice',
      badgeOpen: `Resolve it in the sidebar panel “${APP_NAME}”`,
      panel: APP_NAME,
      taskPanelTitle: APP_NAME,
      checkinTab: 'Daily check-in', rosterTab: 'Genshin Impact', rosterSync: 'Sync characters', rosterBusy: 'Syncing…',
      gsUpdate: 'Update characters', gsUpdateDetails: 'Update details', gsLocal: 'Local snapshot', gsRestore: 'Reading saved characters…',
      gsUnsaved: 'Update not saved. Refreshing or restarting will discard it. Check the archive, disk space and folder permissions.',
      gsRefreshHint: 'Browse saved data anytime. Select “Update characters” before updating details.', gsStorage: 'Cannot read or save characters. Check the archive and folder permissions.',
      gsRound: 'Current update: {n} / {total} read, not saved yet', gsSaving: 'Saving details…', gsRetained: 'Incomplete update. Previous equipment was kept.',
      gsRemaining: 'Signed out, but saved characters and equipment could not be deleted. Check folder permissions.',
      gsOverview: 'Overview', gsCharacters: 'Characters', gsWeapons: 'Weapons', gsArtifacts: 'Artifacts', gsWishes: 'Wishes',
      gsAdventure: 'Adventure Rank {level}', gsElements: 'Elements', gsLevels: 'Levels', gsOwned: 'Characters owned', gsFive: '5-star characters', gsFour: '4-star characters',
      gsRarity: 'Filter by rarity', gsAllStars: 'All rarities', gsLevel: 'Filter by level', gsAllLevels: 'All levels', gsSort: 'Sort characters',
      gsOrder: 'Default order', gsByLevel: 'Highest level', gsByStar: 'Highest rarity', gsByFriend: 'Highest friendship', gsStep: 'Sync characters, then select “Update details” to save talents and equipment for your next visit.',
      gsCommunity: 'Dabieye needs manual verification. Return to Daily check-in.',
      gsNoMatch: 'No matching records. Try another filter.', gsUnreported: 'Data not reported for {n} character(s).', gsNoGear: 'Not equipped',
      gsVerifyTitle: 'Verify to sync Genshin details', gsVerifyDetail: 'Complete verification yourself to resume this batch only. Select “Continue sync” for later batches.',
      gsSync: 'Sync details', gsContinue: 'Continue sync', gsStop: 'Stop', gsStopped: 'Stopped. Sync characters again before reading details.', gsStale: 'The list changed or expired. Sync characters again.',
      gsProgress: 'Details {n} / {total}', gsPrevious: 'Previous details', gsPartial: 'Partial data. Only known equipment is shown.', gsEditing: 'Syncing details…', gsMissing: 'Not reported',
      gsGearHint: 'Only equipped items from synced characters, not your inventory.', gsGearEmpty: 'No such items in the loaded details.', gsDetailHint: 'Use “Update details” to read talents and equipped items.',
      gsBack: 'Back to list', gsTalent: 'Talents · Normal / Skill / Burst', gsOwner: 'Equipped by {name}', gsRefine: 'Refinement {n}', gsType: 'Weapon type', gsWeaponQuery: 'Search weapons',
      gsSet: 'Set', gsSlot: 'Slot', gsMain: 'Main stat', gsAny: 'All', gsUnknown: 'Unknown',
      gsPos1: 'Flower', gsPos2: 'Plume', gsPos3: 'Sands', gsPos4: 'Goblet', gsPos5: 'Circlet',
      gsType1: 'Sword', gsType10: 'Catalyst', gsType11: 'Claymore', gsType12: 'Bow', gsType13: 'Polearm',
      wishLocal: 'Local wish archive', wishFile: 'Select a UIGF v4.0–4.2 file', wishHelp: 'Only the selected UID is imported. Max 10 MiB. Stored locally until sign-out.',
      wishChoose: 'Choose local archive', wishFirst: 'Saved wishes are available offline. Sync characters for this server before importing.', wishEmpty: 'No wishes imported on this server.',
      wishInvalid: 'Check the UIGF version, records and selected UID.', wishSize: 'Files must be 10 MiB or smaller.', wishLimit: 'Local archive would exceed 32 MiB. Not saved.',
      wishPreview: '{added} new · {duplicates} duplicates · {conflicts} conflicts. Existing records are kept.', wishConfirm: 'Confirm import', wishCancel: 'Cancel', wishSaved: 'Wishes saved.',
      wishStorage: 'Cannot access the local archive. Check disk space and permissions.', wishExpired: 'Preview expired. Choose the file again.', wishClear: 'Clear server', wishSure: 'Confirm deletion', wishErased: 'Wishes cleared for this server.',
      wishWarn: 'Deleting this login also deletes all saved characters, equipment and wishes for this account.', wishRemaining: 'Signed out, but local wishes could not be deleted. Check folder permissions.',
      wishScope: 'Imported records only · UTC+8', wishUnknown: '{n} records have no rarity. Star totals are incomplete.', wishLatest: 'Latest 5-star', wishTotal: 'Total wishes', wishPool: 'Wish type',
      wish100: 'Beginners’', wish200: 'Standard', wish301: 'Character event', wish302: 'Weapon event', wish500: 'Chronicled', wishPrev: 'Previous', wishNext: 'Next', wishLoading: 'Reading local archive…',
      rosterIntro: 'Read characters for this account on demand. This does not run check-in.', rosterLogin: 'Sign in to miHoYo to sync your characters.',
      rosterServer: 'Genshin server', rosterChoose: 'Choose a server', rosterSearch: 'Search characters', rosterFilter: 'Filter by element', rosterAll: 'All elements',
      rosterCount: '{shown} / {total} characters', rosterTime: 'Last sync: {at}', rosterNothing: 'No matching characters. Try another filter.', rosterEmpty: 'miHoYo returned no characters.',
      rosterStars: '{n}★', rosterCons: 'C{n}', rosterFriend: 'Friendship {n}',
      rosterPyro: 'Pyro', rosterHydro: 'Hydro', rosterAnemo: 'Anemo', rosterElectro: 'Electro', rosterDendro: 'Dendro', rosterCryo: 'Cryo', rosterGeo: 'Geo',
      rosterVerify: 'Verification required. Open your Genshin record in the miHoYo app, complete verification, then sync again.',
      rosterBindingVerify: 'The server lookup needs verification. Check your account in the miHoYo app and sync again.',
      rosterVerifyTitle: 'Verify to sync Genshin characters',
      rosterVerifyHint: 'Complete the official check below within two minutes. This sync will resume automatically.',
      rosterChecking: 'Verifying and syncing characters…', rosterCancelled: 'Verification canceled. Sync did not resume.',
      rosterTimeout: 'The two-minute verification window expired. Sync again.', rosterRejected: 'Miyoushe did not accept record verification. Try again later.',
      rosterProof: 'The verification widget returned incomplete data. Nothing was submitted. Sync again.',
      rosterExtra: 'Additional verification required. Check your Genshin record in the miHoYo app.',
      rosterVerifyHttp: 'The verification service returned an HTTP error. Try again later.',
      rosterVerifyResponse: 'Unrecognized response format from the verification service.',
      rosterTicket: 'Miyoushe did not return a usable record verification ticket. Sync stopped.',
      rosterSubmitLate: 'Verification expired before the plugin received your answer. Sync again.',
      rosterMissing: 'The plugin could not find this verification. Sync again.',
      rosterReplaced: 'A newer sync replaced this verification. Use the latest verification window.',
      rosterUsed: 'Already submitted. Check the sync result. No duplicate was sent.',
      rosterUnavailable: 'Could not load Genshin verification. Retry later or check the record in the miHoYo app.',
      rosterExpired: 'Your session expired. Sign in again to sync.', rosterNoRole: 'No mainland Genshin profile is bound to this account.',
      rosterChanged: 'Account or server changed. Check your selection and sync again.', rosterPrivate: 'Record unavailable. Check Genshin record permissions in the miHoYo app.',
      rosterWait: 'A check-in or sync is in progress. Try again later.', rosterFailed: 'Cannot read the character list. Please try again later.', rosterNetwork: 'Network request failed. Check your connection and retry.',
      taskName: 'Daily check-in',
      taskFrequency: 'Schedule',
      taskRandom: ' (random inside the window)',
      taskNextRun: 'Next run',
      taskLastRun: 'Last game check-in',
      taskPause: 'Pause',
      taskResume: 'Resume',
      taskRunHistory: 'Run history',
      taskNoHistory: 'No runs recorded yet.',
      taskStateActive: 'Active',
      taskStatePaused: 'Paused',
      taskStateAnonymous: 'Not signed in',
      taskStateExpired: 'Session expired',
      taskResumed: 'Automatic check-in resumed',
      taskPaused: 'Automatic check-in paused',
      runTitle: 'Recent check-ins',
      runGameSummary: 'Games: {summary}',
      colTarget: 'Check-in target',
      colRewardOrNote: 'Reward / note',
      runSigned: 'Successful in this record:',
      runAccounts: 'accounts',
      runAuto: 'Automatic',
      runAt: 'At',
      runDone: 'Done',
      runPartial: 'Incomplete',
      runAccountUnit: ' accounts',
      colStatus: 'Status',
      colReward: 'Reward',
      colTotal: 'Total days',
      runFooterDone: 'The targets in this game record were completed.',
      runFooterPartial: 'This game record is incomplete. See the individual results.',
      yes: 'yes',
      no: 'no',
      outcomeFirstBind: 'Manual first sign-in',
    }

    const OUTCOME_TONE = {
      signed: 'ok',
      already: 'ok',
      'no-role': '',
      captcha: 'warn',
      expired: 'error',
      'not-bound': 'warn',
      'first-bind': 'warn',
      error: 'error',
    }

    const OUTCOME_KEY = {
      signed: 'outcomeSigned',
      already: 'outcomeAlready',
      'no-role': 'outcomeNoRole',
      captcha: 'outcomeCaptcha',
      expired: 'outcomeExpired',
      'not-bound': 'outcomeNotBound',
      'first-bind': 'outcomeFirstBind',
      skipped: 'outcomeSkipped',
      error: 'outcomeError',
    }

    function apiUrl(path) {
      return new URL(`api/mys/${path}`, document.baseURI).href
    }

    async function requestJson(path, init) {
      const response = await fetch(apiUrl(path), {
        credentials: 'include',
        cache: 'no-store',
        ...init,
      })
      const text = await response.text()
      if (text.trim() === '') {
        if (response.status === 404) throw new Error('host-missing')
        throw new Error(`HTTP ${response.status}`)
      }
      let body
      try {
        body = JSON.parse(text)
      } catch {
        throw new Error(`HTTP ${response.status}`)
      }
      return body
    }

    async function callJson(path, init) {
      const body = await requestJson(path, init)
      if (body !== null && typeof body === 'object' && body.ok === false) {
        const error = Object.assign(new Error(body.error?.message ?? 'request failed'), { code: body.error?.code })
        if (path === 'genshin/characters' && Array.isArray(body.error?.bound)) error.bound = body.error.bound
        const retcode = body.error?.retcode
        if (path === 'genshin/captcha' && error.code === 'verification-failed' && Number.isSafeInteger(retcode) && Math.abs(retcode) <= 99999) error.retcode = retcode
        throw error
      }
      return body
    }

    function fill(template, values) {
      return String(template).replace(/\{(\w+)\}/g, (match, key) => (values[key] === undefined ? match : String(values[key])))
    }

    function formatTime(value) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
      try {
        return new Date(value).toLocaleString('zh-CN', { hour12: false })
      } catch {
        return new Date(value).toISOString()
      }
    }

    function formatTarget(value, timeZone) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return null
      try {
        return new Intl.DateTimeFormat('zh-CN', {
          timeZone,
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).format(new Date(value))
      } catch {
        return formatTime(value)
      }
    }

    function shortTime(value) {
      const text = formatTime(value)
      return text.replace(/^\d{4}[/-]/, '')
    }

    function clockToMinutes(text) {
      const match = /^(\d{1,2}):(\d{2})$/.exec(String(text ?? '').trim())
      if (match === null) return null
      const hour = Number(match[1])
      const minute = Number(match[2])
      if (hour > 23 || minute > 59) return null
      return hour * 60 + minute
    }

    function minutesToClock(minutes) {
      const value = Math.max(0, Math.min(1439, Math.round(minutes)))
      return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
    }

    /** One accent per game, so a multi-game result list stays scannable. */
    function awardsText(awards) {
      if (!Array.isArray(awards) || awards.length === 0) return '—'
      return awards
        .filter((award) => award !== null && typeof award === 'object')
        .map((award) => `${award.name ?? ''}${award.cnt === undefined ? '' : `×${award.cnt}`}`)
        .join('、')
    }

    // Local semantic controls; DS styles are shared through theme tokens only.
    function Button({ variant = 'outline', size = 'md', className, children, ...rest }) {
      const mapped = variant === 'primary' ? 'primary' : variant === 'danger' ? 'ghost' : 'outline'
      return h('button', {
        type: 'button',
        ...rest,
        className: ['mys-btn', `mys-btn-${mapped}`, size === 'sm' ? 'mys-btn-sm' : '', variant === 'danger' && 'mys-danger-text', className].filter(Boolean).join(' '),
        children,
      })
    }

    function Switch({ id, checked, onChange, label, disabled }) {
      return h('button', {
        type: 'button',
        id,
        role: 'switch',
        'aria-checked': checked === true,
        'aria-label': label,
        disabled: disabled === true,
        className: 'mys-switch',
        onClick: () => { if (!disabled) onChange(!checked) },
      }, h('span', { className: 'mys-knob', 'aria-hidden': true }))
    }

    function SettingsGroup({ title, desc, id, children }) {
      return h('section', { className: 'mys-settings-group', 'aria-labelledby': id && title ? `${id}-title` : undefined, 'aria-describedby': id && desc ? `${id}-desc` : undefined },
        (title || desc) ? h('div', { className: 'mys-card-head' },
          h('div', { className: 'mys-card-head-text' },
            title ? h('h2', { className: 'mys-card-title', id: id ? `${id}-title` : undefined }, title) : null,
            desc ? h('div', { className: 'mys-card-desc', id: id ? `${id}-desc` : undefined }, desc) : null)) : null,
        children)
    }

    const COMMUNITY_ZONE = 'Asia/Shanghai'
    const gameCaptcha = (code) => code === 'CAPTCHA' || code === 'CAPTCHA_REQUIRED'

    function scopeTime(at, zone, includeTime = false) {
      if (!Number.isFinite(at) || !Number.isFinite(new Date(at).getTime())) return null
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
        ...(includeTime && { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }),
      }).formatToParts(new Date(at))
      const pick = (type) => parts.find((part) => part.type === type)?.value
      const day = [pick('year'), pick('month'), pick('day')].join('-')
      return includeTime ? `${day} ${[pick('hour'), pick('minute'), pick('second')].join(':')}` : day
    }

    function recordTime(record, zone, day, t) {
      // Compare the record's own business day, never infer shared run membership.
      try {
        const when = scopeTime(record.at, zone, true)
        const historical = (day ?? when?.slice(0, 10)) < scopeTime(Date.now(), zone)
        return `${when ?? day ?? '—'} (${zone})${historical ? ` · ${t('recordHistorical')}` : ''}`
      } catch { return formatTime(record.at) }
    }

    function isCurrentCoinSnapshot(balance, balanceError) {
      return balance?.day === scopeTime(Date.now(), COMMUNITY_ZONE) && !balanceError
    }

    // Small offline identification images. Source and rights: THIRD_PARTY_NOTICES.md.
    const GAME_ICONS = {
      genshin: 'data:image/webp;base64,UklGRuAKAABXRUJQVlA4WAoAAAAQAAAARwAARwAAQUxQSGMCAAABkFzbdmJHVyUzN0MGxiCYc8BhM4++Y2A7Df+Z2QkwBNBs9ohL0luruKQXQEQ4DIC2bUCOsNI9JU5ANgopADzqeD+/dHR8rdT18dHS/PuOR7GHZI1CAmh+u/jfpxT6/xffNgOQwp56NLJ+TQGV0saEMEYrRQGv10ceWRKBelX4SUS+MibtYIzyiehn4RUgc1c91Hz7S6S0oYw0WhH9/V4DL1/RA/r3Q0W5GIr9AcDLgRJUTsZVfjFViZIct9G2RTqiLAhNW22QmfXAGSmyRkVnAyjJuMZVuGyGGs8UEm/IaLJKbegNZIY1lnIb1m5iLDUkBnVU25Z6MCU8NF1RsBwEXTbDS/z21GyRIidUtF3jiaTadLhcxQxkwuo2yriCUaYbMl47jF/IzWUOYyWJL9Gau9KXSPLE8xOjXUKbk+fCC3MhzG5TIagIPPoVZrfp1yOIEgyH2XUaRonAhnEPswGBxlsyrmHothF4Rz45p0/vgCJp99BURP3/cO9++7++3ecBv+N9uOew/bBAigMULSxxOSwfkuEAQ4fHXHB8TUx4o7hA8wGfDZ+L8LmhZTaffz7fxw9sfh862Pxe8fn9ZPN7zuj/hc//ncAmh//fTU79AJ/+hE2/xKd/Y9NPcupvI6nHbb/dk9i4zzDo/2OlbR7zCDw0O5+PEkpDDuc1HvPjOCSbeZbRfJ0pBm3P+4Moye4/bNv0H7Zj/kNGWTVl0Q+pQkk+f2bggIM/AwgPtT9s+EU/auAJC/7V64m8/tXEa0Cy8dOs+nvF45z+niVREvEbOz/MLx2d3Gh9c3K0NP+hM5ffCABWUDggVggAALAjAJ0BKkgASAA+VSSNRSOiIRUs/pQ4BUSyAFub44j7S79FvARwrDvq522HmA/Zz9gPdv/ID3dbxH6AH7Hemz7KHlj44B5Q/5Twn8bfov2t/p/NQ6J8TP3g/LcOvxh/rfUC/GP57/lN+3AB9RP9dxn9yb/tfKg8HagB+av+j6d3/X/mPPX+cf4j/v/5n4BP5f/V/+D60Xsi9H39XGxiMDWd+cEStXaEY/ojueYmRme0FbKoOHh2pSzH30+nMaall6xPK355zMUqm3Tl1/8vPbPeyZa4/kXe09BgjZY5H2los1JKhxdDEMKsK087VSHPtHjV6HnltY1cp/Jp+jCbi2JzMAdijX2zvnnZ8ZNWIeDAPlbqIlfC3hFhg7UKXfkEu/3Lw4NnAAD+/+GK7/AwyllxvrX7Ob1Q3/7iGF0ts8E4sWif9M+Txr6EBrESj2JZ8u1OM+r6huXtZVk06mt3912rVNd/eCjsbu9c1P1NGP6mL+VFUnWyqfMEFfckZERgRUgSZxdy5546RAi9PWmevEQ9KFoDWjbXgJJoId2J90fG2yuObVf0O9Xn8lST/21HrRdvsoVe0i5+nNXuI/8/yney4TfQX7HsQPd94AgvJVoqYGJvzjxByEXvUNNrNJd0+95nGCiS78nHBtvIgfF3c5C7z5eOfv5dwialTL21tMA/NfFtug2rmSMq4uR9QdCz+83S0S8kbrVR9Vgc2964ISwSHIe1BZRmkAxNl5bs3LMFvzt9Dr3pVL/k77TIwX/sVk27zcmYeh25oDZAf/CAmnxF7sid/bHqXvaofTHYDyhO1OHW4q///+I775HV8UQTfUKsVGMBGk4LldogU4qSDPwj2d0T3K//cVQUy2UmOsoxtf1dkACGN5W4ycLBoKTfl1DT+QGP3kyz77u/Hpj5zD5ZJctOcRXikiP70AcUGuJhXWjDAk4viaBl2wT8MlmoBixY48HIvBYo+UdEPz1CV8mR0wYWWzUJffRQWwRGqiUtwhgnnwLYSI9JFYNw5owkp3iGy04IRl01If0JqBz7n7lbh7PCJvER4F7GG9Xk8VEEVrUlhd/zxkkbGPYmiFepORKzdTaMa6N5xwSO6uTZcIu9Hx4j2FZoYpGU00VbTf4Ft7lf9jPPYfugBbZyZWi27TUmAswgJ974MQgraCfQbu0p343twyps+ijYtK8/94mB5GwQEyjYvw5j3i3siOswQmYsjNaK+yR5L+ImNtVjpOuKCpsChJi4Ls7vtUX8QXVjsOry8zTgUr9cZ0De/GrieiuZa1T+Ar7LtAcKWVGAa7WYiwB7iwcVQPOVvDBo2HfaqEkXGgSflPleVUGYFP9iqUxGzG4/lbqvyFd1sCDrktQjDChZwkI5FX9XzjSXPdCV/eNr9zYZs4chcV20F8fYbuL930eQC9660cSh+qYiSX5zikl+iLaTo2sh8RUex+Im6qtrMdPddSjC6iHYh96gLXjFkttnZSu/qPkAmGS76y5+i4OGw6fPIlOmz6Kyfg0nx9Hjkx5Ef4syZtOon1lPYvCasVuxB8Gl3YNJbcogJiCOoioxZD4Gu0kMyDi41k7zdlXov8tL+ArHuVsHD1rcT0bt+Y7V5PTEb3G3jB9HoSNQag1yqV+YEE0qk2tPIdxxb3XvIa86/aIRrqmJ82371QhmXy2kgJ69AiNLSO87Ra3CUgyVs9v+QfLJJs+Yyme/pbYNx6CKghrRbyfnzGQnjk0rESCT0aMbPwntU5eu5UIOAySCxUjPjIwOAGC0U/nrhOboGp+aeKVQ+LekrPSvjOvTiyZX5T3PhS/jLXm6K82tK87qfl+WPiH6tswH4MPR/iBUEPn8qLDbnYd8C+6HH+Fgk/dydrlc6SXrj/dAKzZx1B4G64vuvNNCUQafwmFOGvzlkK5La1AlC6XNHK1xt7YoZR5hdb8CnAmD8ajEPgrnS82EH+06ZbsCJAfoFulNA1QPaPTyl9rMViHJo6AkQqAeFowz3cDvOxsJehqVM1ALhscTOpZvB4A25Ini2gFb9Rg2FyzNu1KtNkQwv/NIxfqzagIUzqiMXfWLauKssOk0qCc7RtlxK6XN/cwwRnNvhG55DWEiPb7FEF/46gLEBRi9mpDcMJLUebww2Gwh5K7SZTcf6XeSkaPwjOiweKlt/AtDElxy5b901oQ4nqoVTCq5MZvy8s+FOREZtokgPSXRyewonOn9PlZ5ZjmKqmlyNX7oQutp47tp4F/VU2z5K9ic47r+OhScmGng9/Enx4G2Hz/UjIwhl5voR+r5CM/4BAIGmLZx2Ib6r6XVL409a17dBV+iYMwlw7/Ps70y0V6jsB+rpW5WpRaMCDZ7xXSY1AMOca9pk4T0qKMHR/VEC+XZY6b8DeHe2ZthrarX0gjWN+THs0PKQYaKFATF4dIY84vCudhbLsc3qxf9X9GOsZMQWoCoTmXRRZXu+LTKk5Sl4d7/U9dpQgAKtoo3kgw3bx+yOAeZ3aKOEjaBCSR0K6NlAZBjUODxA27v2STXNgvsfAfjbXNTvxgcOMx+3tdwy5e3UqbZgBY/fryVL+655Dhoc/O+tThN7IkbwXOT4ptxL5//Ly5sG+g/wxoP2H2lvTi74WyXm5gf58+gztfTmo9/rr0hzkzzPOXUbaRKb3zzNzcwByrBmNvNuzvNRjPSVe7yVSW99lW8WFs3hkjya3WZQpR5hq8hALDTf1Go9PQYQNpiZPC5Rerzfk9fq3B45tL3nJlta5RYQb2ofd+W5WGhaTldy/AYlbxjs8ENi2s5hVCS1jdXKS7qj05n412ETgQMnofW5TrIotXhlwXpWjG6dmr/C0zJUX3at+eYAv/w5kAAAAA=',
      starrail: 'data:image/webp;base64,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',
      zzz: 'data:image/webp;base64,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',
      honkai3: 'data:image/webp;base64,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',
      tears: 'data:image/webp;base64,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',
      bh2: 'data:image/webp;base64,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',
      dabieye: 'data:image/webp;base64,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',
    }

    function GameIcon({ id }) {
      return Object.hasOwn(GAME_ICONS, id)
        ? h('img', { className: 'mys-game-icon', src: GAME_ICONS[id], alt: '', width: 36, height: 36 })
        : null
    }

    function coinSummary(t, { balance, balanceError }) {
      return Number.isFinite(balance?.totalPoints)
        ? `${t('communityBalance')}：${balance.totalPoints}${isCurrentCoinSnapshot(balance, balanceError) ? '' : ` · ${t('communityHistorical')}`}`
        : null
    }

    function CommunityResults({ t, community = {} }) {
      const { uncertainAttempt } = community
      const heading = (record) => h('th', { scope: 'row' }, h(GameIcon, { id: 'dabieye' }), t('communityItem'), record
        ? h('small', { className: 'mys-game-meta' }, recordTime(record, COMMUNITY_ZONE, record.day, t)) : null)
      if (community.captcha || community.verificationChecking) return h('tr', null,
        heading(null),
        h('td', null, h('span', { className: 'mys-status', 'data-outcome': 'captcha', role: 'status' }, t(community.verificationChecking ? 'communityVerifyChecking' : 'communityOutcomeCaptcha'))),
        h('td', null, '—'))
      const balanceText = coinSummary(t, community)
      // The host saves the marker before dispatch. A restart can leave an older result alongside it.
      const completedAt = community.lastResult?.finishedAt ?? community.lastResult?.results?.[0]?.at ?? community.lastResult?.at
      const newerAttempt = Number.isFinite(uncertainAttempt?.at) && uncertainAttempt.at > (completedAt ?? 0)
      // A combined run may still be processing games, not this particular attempt.
      const runActive = newerAttempt && community.running
      const lastResult = newerAttempt ? null : community.lastResult
      const lastError = newerAttempt ? null : community.lastError
      const item = lastResult?.results?.[0]
      const captcha = lastError?.code === 'captcha' || item?.outcome === 'captcha'
      const unknown = Boolean(uncertainAttempt) || lastError?.code === 'unknown' || item?.outcome === 'unknown'
      const outcome = runActive ? 'running' : item?.outcome ?? (captcha ? 'captcha' : unknown ? 'unknown'
        : lastError?.code || (lastResult ? lastResult.ok ? 'success' : 'error' : 'none'))
      const outcomes = {
        success: 'communityOutcomeSuccess', 'cached-success': 'communityOutcomeCached', captcha: 'communityOutcomeCaptcha',
        unknown: 'communityOutcomeUnknown', 'auth-unavailable': 'communityOutcomeAuth', expired: 'communityOutcomeExpired',
        error: 'communityOutcomeError', skipped: 'communityOutcomeSkipped', none: 'communityNoResult', running: 'communityRunActive',
      }
      const accepted = outcome === 'success' || outcome === 'cached-success'
      const verificationNote = { cancelled: 'communityVerifyCancelled', expired: 'communityVerifyExpired', invalidated: 'communityVerifyInvalidated', failed: 'communityVerifyRejected' }[item?.verificationStatus]
      const diagnostic = lastError && !['captcha', 'unknown'].includes(lastError.code) ? lastError.message : null
      const note = accepted ? t('communityAccepted') : !captcha && !unknown ? diagnostic || item?.message : null
      const record = newerAttempt ? uncertainAttempt : (item ? lastResult : null)
        ?? (outcome === lastError?.code && Number.isFinite(lastError.at) ? lastError : null)
        ?? (outcome === 'unknown' && Number.isFinite(uncertainAttempt?.at) ? uncertainAttempt : null)
        ?? lastResult
      return h('tr', null,
        heading(record),
        h('td', null, h('span', { className: 'mys-status', 'data-outcome': outcome }, t(outcomes[outcome] ?? 'communityOutcomeError'))),
        h('td', null,
          captcha ? h('div', { className: 'mys-status', 'data-outcome': 'captcha', role: 'status' }, t(verificationNote ?? (accepted ? 'communityBalanceRisk' : 'communityRisk'))) : null,
          unknown ? h('div', { className: 'mys-status', 'data-outcome': 'unknown', role: 'status' }, t(runActive ? 'communityPending' : 'communityUnknown')) : null,
          balanceText ? h('div', null, balanceText) : null,
          note ? h('div', null, note) : (balanceText || captcha || unknown ? null : '—')))
    }

    function CoinSnapshot({ t, balance, balanceError }) {
      const current = isCurrentCoinSnapshot(balance, balanceError)
      const number = (value) => typeof value === 'number' && Number.isFinite(value) ? String(value) : '—'
      return h('section', { className: 'mys-log-snapshot', 'aria-labelledby': 'mys-coin-heading' },
        h('div', { className: 'mys-record-head' },
          h('h4', { id: 'mys-coin-heading' }, t('coinHeading')),
          h('span', { className: 'mys-record-meta' }, balance
            ? `${t('communityBalance')}：${number(balance.totalPoints)} · ${t(current ? 'communityCurrent' : 'communityHistorical')}`
            : t('communityNoBalance'))),
        balanceError ? h('div', { role: 'status', className: 'mys-hint' }, t('communityBalanceFail'), ' ', balanceError.message) : null,
        balance ? h('div', { className: 'mys-meta' },
          h('div', null, t('communityReceived'), '：', number(balance.todayReceived), ' · ', t('communityRemaining'), '：', number(balance.todayRemaining)),
          h('div', null, t('communitySnapshotAt'), '：', recordTime(balance, COMMUNITY_ZONE, balance.day, t))) : null)
    }

    const validRevision = (value) => typeof value === 'string'
      && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value)
    const compatible = (data) => data?.ok === true && data.checkinProtocol === 1
      && validRevision(data.configRevision) && validRevision(data.accountRevision)
      && data.config && typeof data.config === 'object' && !Array.isArray(data.config)

    /** The base of a dirty draft moves only with this queue's own successful saves. */
    function createConfigSaveQueue({ save, changed, initial = null }) {
      let confirmed = initial
      let revision = 0, pending = false, failed = null, queued = null, draining = null
      const view = () => ({ pending, failed, confirmed })
      const markEdited = () => {
        revision++
        pending = true
        failed = null
        changed()
        return revision
      }
      const observe = (snapshot) => {
        if (!pending) confirmed = snapshot
      }
      const acceptSaved = () => {
        failed = null
        changed()
      }
      const drain = async () => {
        while (queued !== null) {
          const job = queued
          queued = null
          if (job.revision !== revision) continue
          try {
            confirmed = await save(job.next, confirmed?.configRevision)
            if (job.revision === revision) pending = false
            changed()
          } catch (failure) {
            // Neither the failed full draft nor newer snapshots derived from it
            // may be replayed after observing another panel's settings.
            revision++
            queued = null
            pending = false
            failed = failure?.code === 'config-conflict' ? 'saveConflict' : 'saveFail'
            await changed()
          }
        }
        draining = null
      }
      const submit = (next, edited = markEdited()) => {
        if (edited !== revision) return draining
        queued = { next, revision: edited }
        draining ??= Promise.resolve().then(drain)
        return draining
      }
      return { markEdited, submit, observe, acceptSaved, view }
    }

    function postJson(path, body) {
      return callJson(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    }

    // Own the status/selection used by both rendering and the click callback.
    function createCheckinPanel({ initialStatus = null, changed }) {
      let status = initialStatus, draft = compatible(status) ? status.config : null, error = null
      let running = false, runIssue = null, needsRefresh = false, readVersion = 0, timer = null
      const canEdit = () => compatible(status) && error === null && !needsRefresh && draft !== null
      const saves = createConfigSaveQueue({
        initial: compatible(status) ? status : null,
        async save(config, configRevision) {
          if (!canEdit()) throw new Error('Host unavailable')
          const originalAccount = status.accountRevision
          const data = await postJson('config/checkin', { config, configRevision })
          if (data?.ok !== true || !compatible(data.status) || data.status.configRevision === configRevision) throw new Error('Invalid check-in configuration response')
          // A settings response can predate a confirmed login/logout. Keep its
          // config acknowledgement, never its stale account, roles or results.
          if (originalAccount !== status?.accountRevision && data.status.accountRevision !== status?.accountRevision) {
            if (!compatible(status)) throw new Error('Account changed')
            status = { ...status, config: data.status.config, configRevision: data.status.configRevision }
            return status
          }
          // Invalidate any older status read still in flight.
          readVersion++
          status = data.status
          error = null
          return data.status
        },
        changed() {
          const { pending, failed, confirmed } = saves.view()
          if (failed) {
            clearTimeout(timer)
            draft = null
            needsRefresh = true
            changed()
            return refresh()
          }
          if (!pending) draft = confirmed?.config ?? null
          changed()
        },
      })
      function observeStatus(data) {
        status = data
        error = null
        needsRefresh = false
        saves.observe(compatible(data) ? data : null)
        if (!saves.view().pending) draft = compatible(data) ? data.config : null
      }
      function accountConfirmed(next) {
        // Drop the previous roster immediately, even if the next poll fails.
        readVersion++
        observeStatus(compatible(next) ? next : null)
        changed()
        void refresh()
      }
      async function refresh() {
        const version = ++readVersion
        try {
          const data = await callJson('status')
          if (version !== readVersion) return
          observeStatus(data)
        } catch (failure) {
          if (version !== readVersion) return
          error = String(failure?.message ?? failure)
        }
        changed()
      }
      function patchDraft(mutate) {
        if (!canEdit()) return
        draft = mutate(structuredClone(draft))
        const edited = saves.markEdited()
        const next = draft
        clearTimeout(timer)
        timer = setTimeout(() => {
          timer = null
          return saves.submit(next, edited)
        }, 650)
      }
      function selection() {
        const { pending, failed, confirmed } = saves.view()
        const targets = {
          gameIds: Object.entries(confirmed?.config.games ?? {}).filter(([, enabled]) => enabled === true).map(([id]) => id),
          dabieye: confirmed?.config.community?.enabled === true,
          accountRevision: confirmed?.accountRevision,
        }
        const blocked = error !== null ? 'runOffline'
          : status !== null && !compatible(status) ? 'incompatibleHost'
            : running || status?.running === true ? 'runBusy'
              : pending ? 'saving'
                : failed ? failed
                  : confirmed === null || needsRefresh ? 'runLoading'
                    : !targets.gameIds.length && !targets.dabieye ? 'noTargets'
                      : !status?.login || status.login.state === 'anonymous' ? 'runLogin' : null
        return { targets, blocked }
      }
      async function runNow(renderedTargets) {
        const { targets, blocked } = selection()
        if (blocked !== null) return
        // A poll can update the controller before React renders the new view.
        // Both targets and account must be the ones the button displayed.
        if (renderedTargets.accountRevision !== targets.accountRevision
          || renderedTargets.dabieye !== targets.dabieye
          || renderedTargets.gameIds.length !== targets.gameIds.length
          || !renderedTargets.gameIds.every((id) => targets.gameIds.includes(id))) {
          runIssue = renderedTargets.accountRevision !== targets.accountRevision ? 'accountChanged' : 'staleTargets'
          changed()
          return
        }
        running = true
        runIssue = null
        changed()
        try {
          const response = await postJson('run/checkin', targets)
          if (response?.ok !== true || response.started !== true) throw new Error('Check-in start was not confirmed')
        } catch (failure) {
          if (['targets-changed', 'account-changed'].includes(failure?.code)) {
            needsRefresh = true
            runIssue = failure.code === 'account-changed' ? 'accountChanged' : 'targetsChanged'
          } else {
            runIssue = 'runFailed'
          }
          changed()
        } finally {
          await refresh()
          running = false
          changed()
        }
      }
      return {
        patchDraft, refresh, runNow, accountConfirmed,
        acceptSaved: () => { if (canEdit()) saves.acceptSaved() },
        cancelDebounce: () => clearTimeout(timer),
        view: () => {
          const { targets, blocked } = selection()
          const { pending, failed } = saves.view()
          return { status, error, draft: canEdit() ? draft : null, canEdit: canEdit(), runIssue, targets, runBlocked: blocked, saveFeedback: failed ?? (pending ? 'saving' : null) }
        },
      }
    }

    function useCheckinPanel(initialStatus) {
      const [, render] = useState(0)
      const [panel] = useState(() => createCheckinPanel({ initialStatus, changed: () => render((revision) => revision + 1) }))
      useEffect(() => {
        let stopped = false, timer
        async function tick() {
          await panel.refresh()
          if (!stopped) timer = setTimeout(tick, panel.view().status?.running ? 1500 : 4000)
        }
        void tick()
        return () => {
          stopped = true
          clearTimeout(timer)
          panel.cancelDebounce()
        }
      }, [panel])
      return panel
    }

    const sendDiagKey = 'mys-checkin:last-sms-diagnostic:v1'
    const sendCodes = new Set(['bad-phone', 'bad-request', 'flow-changed', 'flow-expired', 'flow-busy', 'flow-state', 'sms-cooldown',
      'invalid-response', 'invalid-challenge', 'invalid-proof', 'challenge-failed', 'challenge-expired', 'challenge-stale', 'challenge-limit',
      'outcome-unknown', 'network-error', 'upstream-rejected', 'rate-limited', 'login-failed', 'session-changed'])
    const challengeFields = new Set(['header', 'data', 'session_id', 'mmt_type', 'use_v4', 'gt', 'challenge', 'new_captcha', 'success', 'risk_type'])
    let lastSendDiagnostic = null
    // Always reconstruct a small record: neither responses nor free-form exceptions enter storage or the UI.
    function safeSendDiagnostic(d) {
      if (!d || !['start', 'send'].includes(d.step) || !['notSent', 'confirmed', 'challenge', 'rejected', 'unknown'].includes(d.result) ||
          !Number.isSafeInteger(d.at) || d.at < 0 || d.at > 8640000000000000) return null
      return { at: d.at, step: d.step, result: d.result, code: sendCodes.has(d.code) ? d.code : null,
        ...(d.step === 'send' && d.code === 'invalid-challenge' && challengeFields.has(d.challengeField) ? { challengeField: d.challengeField } : {}),
        retcode: Number.isInteger(d.retcode) && Math.abs(d.retcode) <= 2147483647 ? d.retcode : null, pollFailed: d.pollFailed === true }
    }
    function readSendDiagnostic() {
      if (lastSendDiagnostic) return lastSendDiagnostic
      try {
        const raw = window.localStorage.getItem(sendDiagKey)
        if (raw && raw.length <= 512) lastSendDiagnostic = safeSendDiagnostic(JSON.parse(raw))
      } catch { /* unavailable desktop storage: keep this session's diagnostic in memory */ }
      return lastSendDiagnostic
    }

    /** Memory-only callbacks, shared by the account and community login CTAs. */
    function createSmsController({ request, changed, confirmed, onDiagnostic = () => {}, now = Date.now }) {
      let state = null, generation = 0, revision = 0, locked = false
      let diagnostic = null
      const record = (step, result, code, details, pollFailed = false) => {
        diagnostic = lastSendDiagnostic = safeSendDiagnostic({ at: now(), step, result, code, retcode: details?.retcode, challengeField: details?.challengeField, pollFailed })
        try { window.localStorage.setItem(sendDiagKey, JSON.stringify(diagnostic)) } catch { /* optional persistence */ }
        onDiagnostic(diagnostic)
      }
      const publish = () => changed(state && { ...state })
      const cancelId = (flowId) => { if (flowId) void request('login/cancel', { flowId }).catch(() => {}) }
      const errorKey = (code) => ({ 'sms-code-invalid': 'smsWrongCode', 'sms-cooldown': 'smsCooldown', 'flow-expired': 'smsExpired', 'flow-changed': 'smsExpired', 'rate-limited': 'smsRateLimited', 'challenge-expired': 'smsExpired', 'official-action-required': 'smsOfficialAction', 'game-validation-failed': 'smsGameValidation', 'community-validation-failed': 'smsCommunityValidation', 'outcome-unknown': 'smsOutcomeUnknown', 'upstream-rejected': 'smsRejected', 'invalid-response': 'smsInvalidResponse', 'network-error': 'smsNetwork' })[code] ?? 'smsFailed'
      const sendRejected = code => ['upstream-rejected', 'rate-limited', 'sms-cooldown'].includes(code)
      const setError = (key, diagnostic) => {
        state.error = key
        state.stage = key && ['sms', 'login', 'ltoken', 'cookie'].includes(diagnostic?.stage) ? diagnostic.stage : null
        state.retcode = key && Number.isInteger(diagnostic?.retcode) && Math.abs(diagnostic.retcode) <= 2147483647 ? diagnostic.retcode : null
      }
      const accept = (data) => {
        if (data.state === 'confirmed' && data.ok === true) {
          generation++; revision++; locked = false; state = null; publish(); confirmed(data); return
        }
        if (data.flow && state.flow && data.flow.flowId !== state.flow.flowId) {
          state.challenge = null; setError('smsExpired'); return
        }
        if (Object.hasOwn(data, 'flow')) state.flow = data.flow
        if (data.ok === false && (data.flow === null || ['official-action-required', 'game-validation-failed', 'community-validation-failed'].includes(data.error?.code))) state.fatal = true
        state.challenge = data.challenge ?? (state.challenge?.challengeId === data.flow?.challenge?.challengeId ? state.challenge : null)
        setError(data.ok === false ? errorKey(data.error?.code) : null, data.diagnostic)
      }
      const perform = async (path, payload) => {
        if (!state || locked || state.fatal) return
        const sending = path === 'login/send' || (path === 'login/challenge' && state.flow?.challenge?.checkpoint === 'sms')
        locked = true; state.busy = true; setError(null)
        const gen = generation
        revision++; publish()
        try {
          if (path === 'login/send' && !state.flow) {
            record('start', 'notSent')
            const start = await request('login/start', { phone: state.phone })
            if (generation !== gen) { cancelId(start.flow?.flowId); return }
            state.phone = ''
            accept(start)
            if (!start.ok || !state.flow) { record('start', 'notSent', start.error?.code, start.diagnostic); return }
            payload = { flowId: state.flow.flowId }
          }
          if (sending) {
            record('send', 'unknown')
            state.sendHint = 'smsSendPending'
            state.previousResendAt = path === 'login/send' ? state.flow?.resendAt ?? 0 : null
            publish()
          }
          const data = await request(path, payload)
          if (generation !== gen) return
          state.code = ''
          accept(data)
          if (sending && state) {
            state.sendHint = data.ok === true && data.flow?.status === 'code-sent' ? 'smsCodeSent'
              : data.ok === true && data.flow?.challenge?.checkpoint === 'sms' ? (state.challenge ? 'smsSendChallenge' : 'smsSendChallengeUnavailable')
              : sendRejected(data.error?.code) ? 'smsSendRejected' : 'smsSendUnknown'
            const result = state.sendHint === 'smsCodeSent' ? 'confirmed' : state.sendHint === 'smsSendRejected' ? 'rejected'
              : state.sendHint.startsWith('smsSendChallenge') ? 'challenge' : 'unknown'
            record('send', result, data.error?.code, data.diagnostic)
          }
        } catch { if (generation === gen && state) {
          state.code = ''; setError('smsFailed')
          if (sending && state.sendHint === 'smsSendPending') state.sendHint = 'smsSendUnknown'
        } }
        finally { if (generation === gen && state) { locked = false; state.busy = false; revision++; publish() } }
      }
      const cancel = () => {
        const id = state?.flow?.flowId
        generation++; revision++; locked = false; state = null; publish(); cancelId(id)
      }
      return {
        open() { if (state) return; diagnostic = null; generation++; state = { phone: '', code: '', flow: null, challenge: null, busy: false, error: null }; publish() },
        setPhone(value) { if (state && !locked && !state.flow) { state.phone = value; publish() } },
        setCode(value) { if (state && !locked) { state.code = value; publish() } },
        send() {
          if (!state || locked) return
          if (!state.flow && !/^1[3-9]\d{9}$/.test(state.phone)) { setError('smsBadPhone'); publish(); return }
          if (state.flow?.resendAt > now()) return
          return perform('login/send', state.flow ? { flowId: state.flow.flowId } : undefined)
        },
        submit() {
          if (!state || locked) return
          if (!state.flow || !/^\d{6}$/.test(state.code)) { setError('smsBadCode'); publish(); return }
          diagnostic = null // Later login/credential errors do not describe the SMS send.
          return perform('login/submit', { flowId: state.flow.flowId, code: state.code })
        },
        solve(challengeId, result) {
          if (!state || locked || !state.challenge || state.challenge.challengeId !== challengeId || state.challenge.expiresAt <= now()) return
          state.challenge = null
          return perform('login/challenge', { flowId: state.flow.flowId, challengeId, result })
        },
        widgetError(reason) { if (state) { revision++; state.challenge = null; state.code = ''; setError(reason === 'open-failed' ? 'smsWidgetOpenFailed' : 'smsWidgetFailed'); state.fatal = true; publish() } },
        async readState() {
          if (!state?.flow || locked || state.fatal) return
          const id = state.flow.flowId, gen = generation, rev = revision
          try {
            const data = await request('login/state')
            if (gen !== generation || rev !== revision || !state) return
            if (!data.flow || data.flow.flowId !== id) { state.challenge = null; setError('smsExpired'); state.flow = { ...state.flow, status: 'expired' } }
            else {
              state.flow = data.flow
              if (state.challenge?.challengeId !== data.flow.challenge?.challengeId) state.challenge = null
              if (data.flow.status === 'expired') setError('smsExpired')
              else if (state.sendHint === 'smsSendUnknown' && data.flow.status === 'code-sent' && !data.flow.error &&
                (state.previousResendAt === null || data.flow.resendAt > state.previousResendAt)) {
                state.sendHint = 'smsCodeSent'; setError(null)
                record('send', 'confirmed')
              } else if (state.sendHint === 'smsSendUnknown' && data.flow.status === 'phone-ready' && sendRejected(data.flow.error?.code) &&
                (state.previousResendAt === null || data.flow.resendAt > state.previousResendAt)) {
                state.sendHint = 'smsSendRejected'; setError(errorKey(data.flow.error.code), data.flow.error.diagnostic)
                record('send', 'rejected', data.flow.error.code, data.flow.error.diagnostic)
              } else if (data.flow.status === 'verification-required' && data.flow.challenge?.checkpoint === 'sms') {
                state.sendHint = state.challenge ? 'smsSendChallenge' : 'smsSendChallengeUnavailable'
                if (diagnostic && diagnostic.result !== 'challenge') record('send', 'challenge')
              }
            }
            publish()
          } catch { if (gen === generation && rev === revision && state) {
            if (diagnostic && !diagnostic.pollFailed) record(diagnostic.step, diagnostic.result, diagnostic.code, diagnostic, true)
            setError('smsFailed'); publish()
          } }
        },
        cancel, dispose: cancel,
      }
    }

    function createCaptchaBridge({ getWindow, nonce, challenge, onResult, onError, onReady = () => {}, onPhase = () => {}, now = Date.now,
      arm = (fn, ms) => setTimeout(fn, ms), disarm = timer => clearTimeout(timer) }) {
      let done = false, phase = 'loading', timer = null
      const clearOpen = () => { if (timer !== null) disarm(timer); timer = null }
      const fail = () => { if (!done) { done = true; clearOpen(); onError(phase === 'opening' ? 'open-failed' : 'widget-failed') } }
      const send = (data) => getWindow()?.postMessage({ ...data, nonce }, '*')
      return {
        load() {
          if (done) return
          if (now() >= challenge.expiresAt) { fail(); return }
          const config = {}
          for (const key of ['captchaId', 'challenge', 'newCaptcha', 'offline', 'riskType', 'userInfo', 'language']) {
            if (Object.hasOwn(challenge.config, key)) config[key] = challenge.config[key]
          }
          send({ type: 'mys-captcha:init', version: challenge.version, config })
        },
        open() {
          if (done || phase !== 'ready') return
          if (now() >= challenge.expiresAt) { fail(); return }
          phase = 'opening'; onPhase(phase)
          timer = arm(fail, Math.min(12000, challenge.expiresAt - now()))
          try { send({ type: 'mys-captcha:open' }) } catch { fail() }
        },
        receive(event) {
          if (done || now() >= challenge.expiresAt || event.source !== getWindow()) return
          const data = event.data
          if (!data || data.nonce !== nonce) return
          if (data.type === 'mys-captcha:ready' && phase === 'loading') { phase = 'ready'; onReady(); onPhase(phase); return }
          if (data.type === 'mys-captcha:opened' && phase === 'opening') { clearOpen(); phase = 'opened'; onPhase(phase); return }
          if (data.type === 'mys-captcha:error') { fail(); return }

          if (data.type !== 'mys-captcha:success' || !['opening', 'opened'].includes(phase)) return
          const fields = challenge.version === 'gt4' ? ['captcha_id', 'lot_number', 'pass_token', 'gen_time', 'captcha_output'] : ['geetest_challenge', 'geetest_validate', 'geetest_seccode']
          const raw = data.result, result = {}
          if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return
          for (const field of fields) {
            const value = raw[field]
            if (typeof value !== 'string' || !/^[A-Za-z0-9_~+/.=|:-]{1,8192}$/.test(value)) return
            result[field] = value
          }
          if (JSON.stringify(result).length > 12288) return
          done = true; clearOpen(); onResult(challenge.challengeId, result)
        },
        dispose() { done = true; clearOpen(); send({ type: 'mys-captcha:destroy' }) },
      }
    }

    function CaptchaFrame({ t, challenge, onResult, onError }) {
      const frame = useRef(null), bridge = useRef(null)
      const [html, setHtml] = useState(null), [phase, setPhase] = useState('loading')
      const callbacks = useRef({ onResult, onError }); callbacks.current = { onResult, onError }
      useEffect(() => {
        let stopped = false, timeout
        const current = createCaptchaBridge({ getWindow: () => frame.current?.contentWindow, nonce: crypto.randomUUID(), challenge,
          onResult: (...args) => callbacks.current.onResult(...args), onReady: () => clearTimeout(timeout), onPhase: setPhase, onError: reason => { clearTimeout(timeout); callbacks.current.onError(reason) } })
        bridge.current = current
        window.addEventListener('message', current.receive)
        // Fetch through the authenticated owner carrier. Desktop uses IPC fetch,
        // so an iframe navigation to apiUrl() would not reach the Host there.
        void (async () => {
          try {
            const response = await fetch(apiUrl('login/captcha-frame'), { credentials: 'include', cache: 'no-store' })
            if (!response.ok || !response.headers.get('content-type')?.startsWith('text/html')) throw new Error()
            const text = await response.text()
            if (text.length > 32768) throw new Error()
            if (!stopped) setHtml(text)
          } catch { if (!stopped) callbacks.current.onError() }
        })()
        timeout = setTimeout(() => { if (!stopped) callbacks.current.onError() }, Math.min(30000, Math.max(0, challenge.expiresAt - Date.now())))
        const expiry = setTimeout(() => { if (!stopped) callbacks.current.onError() }, Math.max(0, challenge.expiresAt - Date.now()))
        return () => { stopped = true; clearTimeout(expiry); clearTimeout(timeout); current.dispose(); window.removeEventListener('message', current.receive); bridge.current = null }
      }, [challenge.challengeId])
      return h('div', null,
        phase === 'ready' ? h('button', { type: 'button', className: 'mys-captcha-start', onClick: () => bridge.current?.open() }, t('smsWidgetStart'))
          : phase !== 'opened' ? h('div', { role: 'status', className: 'mys-hint' }, t(phase === 'opening' ? 'smsWidgetOpening' : 'smsWidgetLoading')) : null,
        html !== null ? h('div', { className: 'mys-captcha-viewport', 'data-active': ['opening', 'opened'].includes(phase) }, h('iframe', {
          ref: frame, title: t('smsVerification'), sandbox: 'allow-scripts', referrerPolicy: 'no-referrer', srcDoc: html,
          tabIndex: phase === 'opened' ? 0 : -1, className: 'mys-captcha-frame', onLoad: () => bridge.current?.load(), onError,
        })) : null)
    }

    function CommunityCaptcha({ t, challenge, refresh }) {
      const [phase, setPhase] = useState('widget')
      const [widgetVersion, setWidgetVersion] = useState(0)
      const lock = useRef({ busy: false, solved: false, finished: false })
      async function submit(action, result) {
        const state = lock.current
        if (state.busy || state.finished || (action === 'solve' && (state.solved || Date.now() >= challenge.expiresAt))) return
        state.busy = true
        if (action === 'solve') state.solved = true
        setPhase('submitting')
        try {
          const response = await postJson('community/captcha', { action, challengeId: challenge.challengeId, ...(action === 'solve' ? { result } : {}) })
          if (response?.ok !== true) throw new Error()
          state.finished = true
          setPhase('done')
        } catch {
          setPhase('request-failed')
        } finally {
          await refresh()
          state.busy = false
        }
      }
      if (phase === 'done') return null
      return h('section', { className: 'mys-banner', 'data-tone': 'warn', 'aria-labelledby': 'mys-community-verification' },
        h('strong', { id: 'mys-community-verification' }, t('communityVerifyTitle')),
        h('div', { role: 'status' }, t({ widget: 'communityVerifyHint', 'widget-failed': 'communityVerifyWidgetFailed', submitting: 'communityVerifySubmitting', 'request-failed': 'communityVerifyRequestFailed' }[phase])),
        phase === 'widget' ? h(CaptchaFrame, {
          key: widgetVersion, t, challenge,
          onResult: (id, result) => id === challenge.challengeId ? submit('solve', result) : undefined,
          onError: () => { if (!lock.current.busy && !lock.current.finished) setPhase('widget-failed') },
        }) : null,
        h('div', { className: 'mys-banner-actions' },
          phase === 'widget-failed' && Date.now() < challenge.expiresAt
            ? h(Button, { size: 'sm', onClick: () => { setWidgetVersion((n) => n + 1); setPhase('widget') } }, t('communityVerifyReload')) : null,
          h(Button, { size: 'sm', disabled: phase === 'submitting', onClick: () => submit('cancel') }, t('communityVerifyCancel'))))
    }

    function useMysLogin({ t, accountConfirmed, onNotice }) {
      const [session, setSession] = useState(null)
      const [sendDiagnostic, onDiagnostic] = useState(readSendDiagnostic)
      const refs = useRef({ accountConfirmed, onNotice, t }); refs.current = { accountConfirmed, onNotice, t }
      const controller = useRef(null)
      if (!controller.current) controller.current = createSmsController({
        request: (path, body) => requestJson(path, body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
        changed: setSession, onDiagnostic,
        confirmed: (data) => { refs.current.onNotice?.(refs.current.t(data.warning ? 'smsSuccessWarning' : 'smsSuccess')); refs.current.accountConfirmed(data.status) },
      })
      useEffect(() => () => controller.current.dispose(), [])
      useEffect(() => {
        if (!session?.flow) return undefined
        const timer = setInterval(() => { void controller.current.readState() }, 2000)
        return () => clearInterval(timer)
      }, [session?.flow?.flowId])
      return { session, sendDiagnostic, busy: session?.busy === true, controller: controller.current, startLogin: () => controller.current.open(), cancelLogin: () => controller.current.cancel() }
    }

    function SendDiagnostic({ t, value }) {
      return h('div', { className: 'mys-meta' }, h('strong', null, t('sendDiag')), h('div', null, value ? [formatTime(value.at),
        t(`diag_${value.step}`), t(`diag_${value.result}`), value.code, value.retcode !== null ? `retcode: ${value.retcode}` : null,
        value.challengeField ? `challengeField: ${value.challengeField}` : null, value.pollFailed ? t('diagPoll') : null].filter(Boolean).join(' · ') : t('sendDiagEmpty')))
    }

    function SmsDialog({ t, session, controller }) {
      const [now, setNow] = useState(Date.now)
      const dialog = useRef(null)
      const close = useRef(controller.cancel); close.current = controller.cancel
      useEffect(() => {
        const previous = document.activeElement
        const root = dialog.current
        root?.querySelector('input:not(:disabled),button:not(:disabled):not([hidden])')?.focus()
        // Focus events leaving an iframe reach the parent document. A document
        // guard also covers controls that become disabled during a request;
        // aria-modal and a bubbling keydown trap alone cannot contain those.
        const containFocus = event => { if (root && !root.contains(event.target)) root.focus() }
        document.addEventListener('focusin', containFocus, true)
        const timer = setInterval(() => setNow(Date.now()), 1000)
        return () => { document.removeEventListener('focusin', containFocus, true); clearInterval(timer); previous?.focus?.() }
      }, [])
      const flow = session.flow
      const seconds = Math.max(0, Math.ceil(((flow?.resendAt ?? 0) - now) / 1000))
      const terminal = session.fatal || (flow && (['error', 'expired', 'candidate-ready'].includes(flow.status) || flow.expiresAt <= now))
      const disabled = session.busy || flow?.busy || terminal || !!session.challenge
      const codeReady = flow?.status === 'code-sent'
      const sendHint = session.sendHint || (codeReady ? 'smsCodeSent' : null)
      const sendStatus = sendHint === 'smsSendUnknown' || sendHint === 'smsSendRejected' ? sendHint
        : terminal ? (session.error ? null : 'smsExpired')
        : session.busy && sendHint !== 'smsSendPending' ? 'smsBusy' : sendHint
      useEffect(() => {
        const root = dialog.current
        if (!root) return
        const active = document.activeElement
        if (!root.contains(active) || active?.disabled) root.focus()
        if (!disabled && codeReady && document.activeElement === root) root.querySelector('input[autocomplete="one-time-code"]:not(:disabled)')?.focus()
      }, [disabled, codeReady, session.error, !!flow])
      const onSubmit = (event) => { event.preventDefault(); if (!disabled) void (codeReady ? controller.submit() : controller.send()) }
      return h('div', { className: 'mys-overlay', role: 'presentation', onClick: event => { if (event.target === event.currentTarget) controller.cancel() } },
        h('div', { className: 'mys-dialog', ref: dialog, role: 'dialog', tabIndex: -1, 'aria-modal': true, 'aria-label': t('smsTitle'), 'aria-busy': session.busy,
          onKeyDown: event => {
            if (event.key === 'Escape') { event.preventDefault(); close.current(); return }
            if (event.key !== 'Tab') return
            const items = [...(dialog.current?.querySelectorAll('input:not(:disabled),button:not(:disabled):not([hidden]),iframe') ?? [])]
            const first = items[0], last = items.at(-1)
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
          } },
          h('h3', { className: 'mys-dialog-title' }, t('smsTitle')),
          h('div', { className: 'mys-hint' }, t('smsHint')),
          h('form', { onSubmit },
            h('label', { className: 'mys-field' }, t('smsPhone'), h('input', { className: 'mys-input', type: 'tel', inputMode: 'tel', autoComplete: 'tel-national', maxLength: 11,
              value: flow ? flow.phoneMasked : session.phone, disabled: !!flow || session.busy, onChange: event => controller.setPhone(event.target.value) })),
            flow ? h('label', { className: 'mys-field' }, t('smsCode'), h('input', { className: 'mys-input', type: 'text', inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 6, value: session.code,
              disabled: !codeReady || disabled, onChange: event => controller.setCode(event.target.value) })) : null,
            session.error ? h('div', { className: 'mys-banner', role: 'alert', 'data-tone': 'warn' }, t(session.error),
              session.stage ? h('div', null, `${t('smsStage')}: ${t(`smsStage_${session.stage}`)} (${session.stage})`) : null,
              session.retcode != null ? h('div', null, `${t('smsRetcode')} (retcode): ${session.retcode}`) : null) : null,
            h('div', { role: 'status', 'aria-live': 'polite', className: 'mys-hint' }, sendStatus ? t(sendStatus) : ''),
            seconds > 0 ? h('div', { className: 'mys-hint', 'aria-live': 'off' }, fill(t('smsCountdown'), { seconds })) : null,
            session.challenge ? h(CaptchaFrame, { key: session.challenge.challengeId, t, challenge: session.challenge, onResult: controller.solve, onError: controller.widgetError }) : null,
            h('div', { className: 'mys-dialog-foot' },
              h(Button, { type: 'button', variant: 'primary', disabled: !!disabled || (!codeReady && seconds > 0), onClick: () => { if (!disabled) void (codeReady ? controller.submit() : controller.send()) } }, t(codeReady ? 'smsSubmit' : 'smsSend')),
              flow ? h(Button, { type: 'button', disabled: !!disabled || seconds > 0, onClick: () => { void controller.send() } }, t('smsResend')) : null,
              h(Button, { type: 'button', onClick: controller.cancel }, t('smsCancel'))),
            // Native form submission supports Enter without giving custom Button
            // wrappers an implicit second submission path.
            h('button', { type: 'submit', hidden: true, disabled: !!disabled, tabIndex: -1, 'aria-hidden': true }))))
    }

    const BADGE_DISMISS_KEY = 'dsh.mys-checkin.dismissed-at'

    /** Frame-wide status pill for a pending verification or the last game error. */
    function OverlayBadge({ t }) {
      const [attention, setAttention] = useState(null)
      const [dismissed, setDismissed] = useState(() => {
        try {
          return window.localStorage.getItem(BADGE_DISMISS_KEY)
        } catch {
          return null
        }
      })

      useEffect(() => {
        let stopped = false
        let timer
        const tick = async () => {
          let body = null
          try { body = await requestJson('status?purpose=attention') } catch { /* Clear stale notices. */ }
          if (stopped) return
          const expiresAt = body?.communityVerificationExpiresAt
          setAttention({ lastError: body?.lastError ?? null, expiresAt })
          const remaining = expiresAt - Date.now()
          timer = setTimeout(tick, remaining > 0 ? Math.min(15000, remaining) : 15000)
        }
        timer = setTimeout(tick, 4000)
        return () => {
          stopped = true
          clearTimeout(timer)
        }
      }, [])

      if (attention?.expiresAt > Date.now()) return h('div', { className: 'mys-badge', 'data-tone': 'warn', role: 'status' },
        h('span', { className: 'mys-badge-text' }, t('communityVerifyBadge')))
      const lastError = attention?.lastError
      if (lastError == null) return null
      const at = String(lastError.at ?? '')
      if (dismissed === at) return null
      const captcha = gameCaptcha(lastError.code)
      const text = lastError.code === 'LOGIN_EXPIRED'
        ? t('badgeExpired')
        : captcha
          ? t('badgeCaptcha')
          : t('badgeRun')
      return h('div', { className: 'mys-badge', 'data-tone': captcha ? 'warn' : 'error', role: 'status', title: t('badgeOpen') },
        h('span', { className: 'mys-badge-text' }, text),
        h('button', {
          type: 'button',
          className: 'mys-badge-close',
          'aria-label': t('badgeDismiss'),
          onClick: () => {
            setDismissed(at)
            try {
              window.localStorage.setItem(BADGE_DISMISS_KEY, at)
            } catch {
              /* private mode */
            }
          },
        }, '×'))
    }

    function revealDisclosure(ref) {
      const details = ref.current
      if (!details) return
      details.open = true
      details.firstElementChild?.focus()
    }

    const gsPages = ['gsOverview', 'gsCharacters', 'gsWeapons', 'gsArtifacts', 'gsWishes']
    const gsElements = ['Pyro', 'Hydro', 'Anemo', 'Electro', 'Dendro', 'Cryo', 'Geo']
    const gsLevels = [['90', 'Lv. 90+'], ['80', 'Lv. 80–89'], ['60', 'Lv. 60–79'], ['1', 'Lv. 1–59']]
    const levelGroup = level => gsLevels.find(([min]) => level >= Number(min))?.[0]

    function gameNav(t, page, change) {
      return h('nav', { className: 'mys-gs-nav', 'aria-label': t('rosterTab') }, gsPages.map((key, index) =>
        h(Button, { key, 'aria-pressed': page === key, onClick: () => change(key),
          onKeyDown: e => {
            const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
            if (!step) return
            e.preventDefault()
            const next = (index + step + gsPages.length) % gsPages.length
            e.currentTarget.parentElement.children[next].focus()
            change(gsPages[next])
          } }, t(key))))
    }

    function gameSelect(label, value, options, update) {
      return h('select', { className: 'mys-input', 'aria-label': label, value, onChange: e => update(e.target.value) },
        options.map(([id, name]) => h('option', { key: id, value: id }, name)))
    }

    function gameOverview(t, { profile, characters }, drill) {
      const total = characters.length
      const unknown = key => {
        const n = characters.filter(c => c[key] == null).length
        return n ? h('span', { className: 'mys-card-desc' }, fill(t('gsUnreported'), { n })) : null
      }
      const tile = (title, filters, count) => h('button', { key: title, className: 'mys-gs-tile', type: 'button',
        'aria-label': `${title} · ${count}`, onClick: () => drill(filters) }, h('span', null, title), h('strong', null, count),
        h('span', { className: 'mys-gs-bar' }, h('i', { style: { width: `${total ? count / total * 100 : 0}%` } })))
      return h(React.Fragment, null,
        h('div', { className: 'mys-plan-head' }, h('strong', null, profile.nickname || t('gsOverview')),
          profile.level ? h('span', { className: 'mys-tag' }, fill(t('gsAdventure'), profile)) : null),
        h('div', { className: 'mys-gs-stats' }, tile(t('gsOwned'), {}, total),
          [5, 4].map(n => tile(t(n === 5 ? 'gsFive' : 'gsFour'), { rarity: String(n) }, characters.filter(c => c.rarity === n).length))),
        unknown('rarity'), h('strong', null, t('gsElements')),
        h('div', { className: 'mys-gs-stats' }, gsElements.map(element => tile(t(`roster${element}`), { element }, characters.filter(c => c.element === element).length))),
        unknown('element'), h('strong', null, t('gsLevels')),
        h('div', { className: 'mys-gs-stats' }, gsLevels.map(([level, title]) => tile(title, { level }, characters.filter(c => levelGroup(c.level) === level).length))), unknown('level'))
    }

    const weaponTypes = [1, 10, 11, 12, 13]
    const positions = [1, 2, 3, 4, 5]
    const statLabel = stat => stat && `${stat.name} ${stat.value}`
    const mainLabel = item => item.main && item.main.name + (item.main.value.endsWith('%') ? ' %' : '')
    function gameIcon(item) {
      return h('span', { className: 'mys-avatar', 'aria-hidden': true }, Array.from(item.name || '—')[0],
        item.icon ? h('img', { key: item.icon, src: item.icon, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onError: e => { e.currentTarget.hidden = true } }) : null)
    }

    function gearCard(t, item, owner, jump) {
      const pos = item.pos
      const kind = pos ? t(`gsPos${pos}`) : t(weaponTypes.includes(item.type) ? `gsType${item.type}` : 'gsUnknown')
      const info = [kind, item.rarity && `${item.rarity}★`, item.level != null && `${pos ? '+' : 'Lv. '}${item.level}`,
        pos ? item.set : item.refinement && fill(t('gsRefine'), { n: item.refinement })]
      return h('div', { className: 'mys-gs-block', key: `${owner?.id ?? ''}:${pos ?? 'w'}` },
        h('div', { className: 'mys-gs-item' }, gameIcon(item), h('div', { className: 'mys-character-info' },
          h('strong', null, item.name || t('gsUnknown')), h('span', null, info.filter(Boolean).join(' · ')))),
        pos ? h('strong', null, statLabel(item.main) || t('gsMissing')) : null,
        pos ? h('div', { className: 'mys-gs-sub' }, item.subs?.map((s, i) => h('span', { key: i }, statLabel(s)))) : null,
        owner ? h(Button, { size: 'sm', onClick: () => jump(owner.id) }, fill(t('gsOwner'), { name: owner.name })) : null)
    }

    function characterDetail(t, hero, data, back) {
      return h('section', { className: 'mys-gs-detail', 'aria-label': hero.name },
        h('div', { className: 'mys-plan-head' }, h('h2', null, hero.name), h(Button, { size: 'sm', onClick: back }, t('gsBack'))),
        h('div', { className: 'mys-card-desc' }, [hero.level && `Lv. ${hero.level}`, hero.constellation != null && fill(t('rosterCons'), { n: hero.constellation }),
          hero.friendship != null && fill(t('rosterFriend'), { n: hero.friendship })].filter(Boolean).join(' · ')),
        !data ? h('div', { className: 'mys-gs-block' }, t('gsDetailHint')) : h(React.Fragment, null,
          h('div', { className: 'mys-plan-head' }, t('gsTalent'), h('strong', null, data.talents.map(n => n ?? '—').join(' / '))),
          h('h3', null, t('gsWeapons')), data.weapon ? gearCard(t, data.weapon) : t('gsMissing'),
          h('h3', null, t('gsArtifacts')), positions.map(pos => {
            const piece = data.artifacts?.find(a => a.pos === pos)
            return piece ? gearCard(t, piece) : h('div', { key: pos, className: 'mys-gs-block' }, `${t(`gsPos${pos}`)} · ${t(data.artifacts ? 'gsNoGear' : 'gsMissing')}`)
          })))
    }

    function equipmentView(t, weapons, characters, details, filters, update, jump) {
      const missing = details ? [...details.values()].filter(data => !data[weapons ? 'weapon' : 'artifacts']).length : 0
      const items = characters.flatMap(owner => {
        const data = details?.get(owner.id)
        const gear = weapons ? (data?.weapon ? [data.weapon] : []) : data?.artifacts ?? []
        return gear.map(item => ({ item, owner }))
      })
      const match = (key, value) => !filters[key] || filters[key] === String(value)
      const shown = items.filter(({ item }) => weapons
        ? match('type', item.type) && match('stars', item.rarity) && (item.name ?? '').toLowerCase().includes((filters.q ?? '').trim().toLowerCase())
        : match('set', item.set) && match('pos', item.pos) && match('main', mainLabel(item)))
      const options = fn => [...new Set(items.map(({ item }) => fn(item)).filter(Boolean))].sort()
      const select = (title, key, choices, fmt = String) => gameSelect(t(title), filters[key] ?? '',
        [['', `${t('gsAny')} · ${t(title)}`], ...choices.map(id => [String(id), fmt(id)])], value => update({ ...filters, [key]: value }))
      return h(React.Fragment, null,
        h('div', { className: 'mys-plan-head mys-card-desc' }, t('gsGearHint'), items.length ? `${shown.length} / ${items.length}` : null),
        missing ? h('div', { className: 'mys-card-desc' }, fill(t('gsUnreported'), { n: missing })) : null,
        !details ? t('gsDetailHint') : !items.length ? (missing || !details.size ? null : t('gsGearEmpty')) : h(React.Fragment, null,
          h('div', { className: 'mys-roster-tools' }, weapons ? h(React.Fragment, null,
            h('input', { type: 'search', className: 'mys-input', 'aria-label': t('gsWeaponQuery'), placeholder: t('gsWeaponQuery'), value: filters.q ?? '', onChange: e => update({ ...filters, q: e.target.value }) }),
            select('gsType', 'type', weaponTypes, n => t(`gsType${n}`)), select('gsRarity', 'stars', [5, 4, 3, 2, 1], n => `${n}★`)) : h(React.Fragment, null,
            select('gsSet', 'set', options(a => a.set)), select('gsSlot', 'pos', positions, n => t(`gsPos${n}`)), select('gsMain', 'main', options(mainLabel)))),
          shown.length ? h('div', { className: 'mys-gs-grid' }, shown.map(({ item, owner }) => gearCard(t, item, owner, jump))) : t('gsNoMatch')))
    }

    const wishPools = ['100', '200', '301', '302', '500']
    const wishErrors = { 'wish-storage': 'wishStorage', 'wish-expired': 'wishExpired', 'wish-limit': 'wishLimit', 'wish-invalid': 'wishInvalid' }

    function WishPanel({ t, visible, snapshot, bound, accountRevision, locked }) {
      const [profiles, setProfiles] = useState([])
      const [selected, setSelected] = useState(null)
      const [filter, setFilter] = useState({ page: 0 })
      const [view, setView] = useState(null)
      const [busy, setBusy] = useState(false)
      const [preview, setPreview] = useState(null)
      const [clearing, setClearing] = useState(false)
      const [feedback, setFeedback] = useState(null)
      const sequence = useRef(0)
      const call = (action, args) => postJson('genshin/wishes', { accountRevision, action, ...args })
      const target = selected ?? bound
      const profileKey = p => [p.region, p.uid].join(':')
      const canImport = snapshot?.rosterId && target && profileKey(target) === profileKey(snapshot.profile)
      function fail(error) {
        setFeedback(wishErrors[error?.code] ?? rosterErrors[error?.code] ?? (error?.name === 'TypeError' ? 'rosterNetwork' : 'wishInvalid'))
      }
      async function load(profile, next, message = null, listArchives = false) {
        const run = ++sequence.current
        setClearing(false); setBusy(true); setFeedback(message); setPreview(null); setView(null)
        try {
          if (!profile || listArchives) {
            const result = await call('list')
            if (run !== sequence.current) return
            const options = result.profiles.filter(p => !bound || profileKey(p) !== profileKey(bound))
            if (bound) options.unshift(bound)
            setProfiles(options)
            profile ??= options[0]
          }
          setSelected(profile ?? null)
          setFilter(next)
          if (!profile) return
          const result = await call('read', { uid: profile.uid, region: profile.region, ...next })
          if (run === sequence.current) setView(result)
        } catch (error) { if (run === sequence.current) fail(error) }
        finally { if (run === sequence.current) setBusy(false) }
      }
      useEffect(() => {
        if (visible) void load(target, filter)
        return () => { sequence.current++ }
      }, [visible])
      if (!visible) return null

      async function chooseFile(event) {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file || !canImport || busy || locked) return
        setPreview(null); setClearing(false); setFeedback(null)
        if (file.size > 10 * 1024 * 1024) return setFeedback('wishSize')
        const run = ++sequence.current
        setBusy(true)
        try {
          const raw = await file.text()
          if (run !== sequence.current) return
          const data = JSON.parse(raw.replace(/^\uFEFF/, ''))
          const entries = Array.isArray(data?.hk4e) ? data.hk4e.filter(p => String(p?.uid) === target.uid) : []
          if (entries.length !== 1 || !Array.isArray(entries[0].list) || !['v4.0', 'v4.1', 'v4.2'].includes(data?.info?.version)) throw new Error()
          const { uid, timezone, list } = entries[0]
          const rows = list.map(({ id, item_id, gacha_type, uigf_gacha_type, name, rank_type, time }) =>
            ({ id, item_id, gacha_type, uigf_gacha_type, name, rank_type, time }))
          const result = await call('preview', { rosterId: snapshot.rosterId, version: data.info.version, entry: { uid, timezone, list: rows } })
          if (run === sequence.current) setPreview(result)
        } catch (error) { if (run === sequence.current) fail(error) }
        finally { if (run === sequence.current) setBusy(false) }
      }

      async function save(clear) {
        if (locked || busy || !target || (clear ? !clearing : !preview || !canImport)) return
        const run = ++sequence.current
        setBusy(true); setFeedback(null); setPreview(null); setClearing(false)
        try {
          if (clear) await call('clear', { uid: target.uid, region: target.region })
          else await call('import', { rosterId: snapshot.rosterId, previewId: preview.previewId })
          if (run === sequence.current) await load(clear ? bound : target, { page: 0 }, clear ? 'wishErased' : 'wishSaved', clear && profiles.length > 0)
        } catch (error) { if (run === sequence.current) fail(error) }
        finally { if (run === sequence.current) setBusy(false) }
      }

      const stats = view?.stats
      const metric = (name, value) => h('div', { className: 'mys-gs-block', key: name }, name, h('strong', { className: 'mys-gs-number' }, value))
      const poolName = code => t(`wish${code === '400' ? '301' : code}`)
      const draw = row => h('div', { className: 'mys-wish-row', key: row.id, 'data-stars': row.star },
        h('time', null, row.time), h('span', null, row.star ? `${row.star}★` : '—'), h('strong', null, row.name || `ID ${row.item}`), poolName(row.type))
      const inactive = busy || locked
      const change = patch => void load(target, { ...filter, page: 0, ...patch })
      return h('div', { className: 'mys-wishes' },
        h('div', { className: 'mys-plan-head' }, h('h2', null, t('wishLocal')),
          profiles.length && target ? gameSelect(t('wishLocal'), profileKey(target), profiles.map(p => [profileKey(p), `${p.region} · UID ${p.uid}`]),
            id => !inactive && load(profiles.find(p => profileKey(p) === id), { page: 0 }))
            : bound ? h(Button, { size: 'sm', disabled: inactive, onClick: () => load(bound, filter, null, true) }, t('wishChoose')) : null),
        canImport ? h('div', { className: 'mys-gs-block' },
          h('label', { className: 'mys-plan-head' }, t('wishFile'), h('input', { type: 'file', accept: '.json,application/json', disabled: inactive, onChange: chooseFile })),
          h('span', { className: 'mys-card-desc' }, t('wishHelp'))) : h('div', { className: 'mys-card-desc' }, t('wishFirst')),
        preview ? h('div', { className: 'mys-gs-block' }, fill(t('wishPreview'), preview.counts), h('div', { className: 'mys-roster-tools' },
          h(Button, { variant: 'primary', disabled: inactive || !preview.counts.added, onClick: () => save(false) }, t('wishConfirm')),
          h(Button, { onClick: () => setPreview(null) }, t('wishCancel')))) : null,
        busy || feedback ? h('div', { role: 'status', className: 'mys-gs-block' }, t(busy ? 'wishLoading' : feedback)) : null,
        !stats?.total ? (!busy && !feedback ? t('wishEmpty') : null) : h(React.Fragment, null,
          h('div', { className: 'mys-plan-head mys-card-desc' }, t('wishScope'), `${stats.from} – ${stats.to}`),
          h('div', { className: 'mys-gs-stats' }, metric(t('wishTotal'), stats.total), metric('5★', stats.five), metric('4★', stats.four)),
          stats.unknown ? h('div', { className: 'mys-card-desc' }, fill(t('wishUnknown'), { n: stats.unknown })) : null,
          h('div', { className: 'mys-gs-stats' }, Object.entries(stats.pools).map(([code, n]) => metric(poolName(code), n))),
          stats.latest ? h('div', { className: 'mys-gs-block' }, t('wishLatest'), draw(stats.latest)) : null,
          h('div', { className: 'mys-roster-tools' }, gameSelect(t('wishPool'), filter.pool ?? '', [['', t('wishPool')], ...wishPools.map(c => [c, poolName(c)])], pool => change({ pool })),
            gameSelect(t('gsRarity'), filter.star ?? '', [['', t('gsAllStars')], ['5', '5★'], ['4', '4★'], ['3', '3★']], star => change({ star }))),
          h('div', null, view.rows.length ? view.rows.map(draw) : t('gsNoMatch')),
          h('div', { className: 'mys-plan-head' },
            h(Button, { size: 'sm', disabled: !view.page || busy, onClick: () => change({ page: view.page - 1 }) }, t('wishPrev')),
            `${view.page + 1} / ${view.pages}`,
            h(Button, { size: 'sm', disabled: view.page + 1 >= view.pages || busy, onClick: () => change({ page: view.page + 1 }) }, t('wishNext'))),
          h('div', { className: 'mys-roster-tools' }, clearing ? h('strong', { role: 'alert' }, `${target.region} · UID ${target.uid}`) : null,
          h(Button, { size: 'sm', variant: 'danger', disabled: inactive,
            onClick: () => { if (clearing) return save(true); setClearing(true); setPreview(null) } }, t(clearing ? 'wishSure' : 'wishClear')),
          clearing ? h(Button, { size: 'sm', onClick: () => setClearing(false) }, t('wishCancel')) : null)))
    }

    const rosterErrors = {
      'roster-storage': 'gsStorage',
      'roster-stale': 'gsStale',
      verification: 'rosterVerify', login: 'rosterExpired', 'no-role': 'rosterNoRole',
      'binding-verification': 'rosterBindingVerify', 'widget-unavailable': 'rosterUnavailable',
      'verification-failed': 'rosterRejected', 'invalid-proof': 'rosterProof', 'verification-extra': 'rosterExtra',
      'verification-http': 'rosterVerifyHttp', 'verification-response': 'rosterVerifyResponse', 'verification-ticket': 'rosterTicket',
      'challenge-expired': 'rosterSubmitLate', 'challenge-stale': 'rosterMissing',
      'challenge-used': 'rosterUsed', 'challenge-replaced': 'rosterReplaced', 'challenge-cancelled': 'rosterCancelled',
      'account-changed': 'rosterChanged', unbound: 'rosterChanged', private: 'rosterPrivate',
      network: 'rosterNetwork', busy: 'rosterWait',
    }

    function savedRoster({ profile, characters, syncedAt, details, detailTime, previous }) {
      return { profile, characters, syncedAt, detailTime, previous,
        details: detailTime ? new Map(details.map(d => [d.id, d])) : null }
    }

    function GenshinRoster({ t, visible, accountRevision, refresh, running, startLogin }) {
      const [profiles, setProfiles] = useState([])
      const [uid, setUid] = useState('')
      const [snapshot, setSnapshot] = useState(null)
      const snapshots = useRef(new Map())
      const [page, setPage] = useState('gsOverview')
      const navigation = useRef(null)
      useEffect(() => {
        if (visible) navigation.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }, [page, visible])
      const [rarity, setRarity] = useState('')
      const [level, setLevel] = useState('')
      const [sort, setSort] = useState('')
      const [focus, setFocus] = useState(null)
      const detailSection = useRef(null)
      useEffect(() => {
        if (focus && page === 'gsCharacters' && visible) detailSection.current?.querySelector('.mys-gs-detail button')?.focus()
      }, [focus, page, visible])
      const [gearFilters, setGearFilters] = useState({})
      const detailRun = useRef(null)
      useEffect(() => () => { detailRun.current = null }, [])
      const [busy, setBusy] = useState(false)
      const [issue, showIssue] = useState(null)
      function setIssue(key, retcode) { showIssue(key ? { key, retcode } : null) }
      const [search, setSearch] = useState('')
      const [element, setElement] = useState('')
      const [challenge, setChallenge] = useState(null)
      const [widgetFailed, setWidgetFailed] = useState(false)
      const activeId = useRef(null)
      const submitting = useRef(false)
      const restoreState = useRef('idle')
      const [restoring, setRestoring] = useState(false)
      // Lock before paint, including callbacks captured before the state update.
      React.useLayoutEffect(function restoreSnapshots() {
        if (!visible || restoreState.current === 'ready') return
        let cancelled = false
        restoreState.current = 'loading'
        setRestoring(true)
        void postJson('genshin/snapshots', { accountRevision, action: 'read' }).then(result => {
          if (cancelled) return
          if (result?.ok !== true || result.accountRevision !== accountRevision) throw new Error()
          const loaded = result.snapshots.map(savedRoster)
          snapshots.current = new Map(loaded.map(s => [s.profile.uid, s]))
          setProfiles(result.profiles)
          choose(loaded[0]?.profile.uid ?? (result.profiles.length === 1 ? result.profiles[0].uid : ''))
        }).catch(error => {
          if (!cancelled) setIssue(rosterErrors[error?.code] ?? 'gsStorage')
        }).finally(() => {
          if (cancelled) return
          restoreState.current = 'ready'
          setRestoring(false)
        })
        return () => { cancelled = true }
      }, [visible, accountRevision])
      function expire(id) {
        if (activeId.current !== id) return
        activeId.current = null
        setChallenge(null)
        setIssue('rosterTimeout')
      }
      useEffect(() => {
        if (!challenge) return undefined
        let timer
        function checkDeadline() {
          if (activeId.current !== challenge.challengeId) return
          const remaining = challenge.expiresAt - Date.now()
          if (remaining <= 0) expire(challenge.challengeId)
          else timer = setTimeout(checkDeadline, remaining)
        }
        checkDeadline()
        return () => clearTimeout(timer)
      }, [challenge])
      if (!visible) return null

      function resetFilters(filters = {}) {
        setFocus(null)
        setSearch('')
        setElement(filters.element ?? '')
        setRarity(filters.rarity ?? '')
        setLevel(filters.level ?? '')
      }

      function choose(next) {
        setGearFilters({})
        setUid(next)
        setSnapshot(snapshots.current.get(next) ?? null)
        setIssue(null)
        resetFilters()
      }

      async function sync() {
        const selected = profiles.find(p => p.uid === uid)
        if (restoreState.current === 'loading' || submitting.current || activeId.current || busy || challenge || running || (profiles.length && !selected)) return
        return submit('genshin/characters', selected ? { uid: selected.uid, region: selected.region } : {})
      }

      function answer(id, action, result) {
        if (!challenge || id !== challenge.challengeId || activeId.current !== id) return
        if (Date.now() >= challenge.expiresAt) return expire(id)
        activeId.current = null
        setChallenge(null)
        const body = { challengeId: id, action, ...(action === 'solve' && { result }) }
        return challenge.forDetails && action === 'solve' ? loadDetails(body) : submit('genshin/captcha', body)
      }

      function acceptChallenge(next, forDetails = false) {
        if (!validRevision(next.challengeId) || next.version !== 'gt3' || !Number.isFinite(next.expiresAt)) throw new Error()
        if (next.expiresAt <= Date.now()) return setIssue('rosterTimeout')
        activeId.current = next.challengeId
        setWidgetFailed(false)
        setChallenge({ ...next, forDetails })
      }

      function remember(next) {
        snapshots.current.set(next.profile.uid, next)
        setSnapshot(next)
      }

      function discardRound(stale = false) {
        const current = snapshots.current.get(uid)
        if (current) remember({ ...current, cursor: null, more: false, pending: null, ...(stale && { rosterId: null }) })
      }

      function failed(error) {
        if (error?.code === 'roster-stale') discardRound(true)
        if (error?.code === 'account-changed') {
          snapshots.current.clear()
          choose('')
          setProfiles([])
          void refresh()
        } else if (error?.bound) {
          // A record failure alone is not proof that a server was unbound.
          const remaining = profiles.filter(p => error.bound.some(b => b.uid === p.uid && b.region === p.region))
          for (const id of snapshots.current.keys()) {
            if (!remaining.some(p => p.uid === id)) snapshots.current.delete(id)
          }
          setProfiles(remaining)
          if (uid && !remaining.some(p => p.uid === uid)) choose(snapshots.current.keys().next().value ?? remaining[0]?.uid ?? '')
        }
        setIssue(rosterErrors[error?.code] ?? (error?.name === 'TypeError' ? 'rosterNetwork' : 'rosterFailed'), error?.retcode)
      }

      function stopDetails() {
        if (!detailRun.current) return
        detailRun.current = null
        submitting.current = false
        setBusy(false)
        // The in-flight cursor may have been consumed. Never replay it.
        discardRound()
        setIssue('gsStopped')
      }

      async function loadDetails(proof) {
        if (!snapshot?.cursor || submitting.current || activeId.current || (!proof && running)) return
        const run = {}
        detailRun.current = run
        submitting.current = true
        setBusy(proof ? 'solve' : 'details')
        setIssue(null)
        let current = snapshot
        try {
          while (detailRun.current === run) {
            const result = proof ? await postJson('genshin/captcha', { accountRevision, ...proof })
              : await postJson('genshin/details', { accountRevision, rosterId: current.rosterId, cursor: current.cursor })
            if (detailRun.current !== run) {
              if (result?.challenge) void postJson('genshin/captcha', { accountRevision, action: 'cancel', challengeId: result.challenge.challengeId }).catch(() => {})
              return
            }
            if (result?.ok !== true || result.accountRevision !== accountRevision || result.rosterId !== current.rosterId) throw new Error()
            if (result.challenge) {
              if (proof) throw new Error()
              return acceptChallenge(result.challenge, true)
            }
            if (!Array.isArray(result.details) || !validRevision(result.cursor) || typeof result.done !== 'boolean') throw new Error()
            if (result.done) {
              setBusy('finish')
              const { rosterId } = current, { cursor } = result
              const saved = await postJson('genshin/snapshots', { accountRevision, action: 'finish', rosterId, cursor })
              if (detailRun.current !== run) return
              if (saved?.ok !== true || saved.accountRevision !== accountRevision || saved.snapshot?.profile.uid !== uid
                || saved.snapshot.profile.region !== current.profile.region) throw new Error()
              remember({ ...savedRoster(saved.snapshot), rosterId, cursor, unsaved: saved.unsaved })
              if (saved.retained) setIssue('gsRetained')
              return
            }
            const pending = new Map(current.pending ?? [])
            for (const item of result.details) pending.set(item.id, item)
            current = { ...current, cursor: result.cursor, pending, more: true }
            remember(current)
            if (proof || result.partial) return
          }
        } catch (error) {
          if (detailRun.current === run) {
            if (error?.code === 'roster-storage') discardRound()
            failed(error)
          }
        } finally {
          if (detailRun.current === run) { detailRun.current = null; submitting.current = false; setBusy(false) }
        }
      }

      async function submit(path, body) {
        submitting.current = true
        setBusy(body.action ?? 'sync')
        setIssue(null)
        try {
          const result = await postJson(path, { accountRevision, ...body })
          if (body.action === 'cancel') {
            if (result?.cancelled !== true) throw new Error()
            setIssue('rosterCancelled')
            return
          }
          if (result?.ok !== true || !Array.isArray(result.profiles)) throw new Error()
          if (result.accountRevision !== accountRevision) throw Object.assign(new Error(), { code: 'account-changed' })
          setProfiles(result.profiles)
          for (const [id, old] of snapshots.current) {
            if (!result.profiles.some(p => p.uid === id && p.region === old.profile.region)) snapshots.current.delete(id)
          }
          if (result.profile === null) { choose(''); return }
          setUid(result.profile.uid)
          if (result.challenge) {
            if (body.action) throw new Error()
            return acceptChallenge(result.challenge)
          }
          if (!Array.isArray(result.characters)) throw new Error()
          remember({ ...savedRoster(result), rosterId: result.rosterId, cursor: result.cursor, unsaved: result.unsaved })
        } catch (error) {
          failed(error)
        } finally { submitting.current = false; setBusy(false) }
      }

      const characters = snapshot?.characters ?? []
      const query = search.trim().toLowerCase()
      const shown = characters.filter(c => (!element || c.element === element) && c.name.toLowerCase().includes(query)
        && (!rarity || c.rarity === Number(rarity)) && (!level || levelGroup(c.level) === level))
      if (sort) shown.sort((a, b) => (b[sort] ?? -1) - (a[sort] ?? -1))
      const label = p => [p.nickname, p.regionName || p.region, `UID ${p.uid}`].filter(Boolean).join(' · ')
      const stat = (key, n) => n == null ? null : fill(t(key), { n })
      const locked = Boolean(restoring || busy || challenge)
      const hero = shown.find(c => c.id === focus)
      const details = snapshot?.details ?? snapshot?.pending
      const openHero = id => { resetFilters(); setFocus(id); setPage('gsCharacters') }
      return h('section', { className: 'mys-page-section mys-gs', 'aria-label': t('rosterTab'), 'aria-busy': Boolean(restoring || busy) },
        h('div', { ref: navigation }, gameNav(t, page, setPage)),
        h('div', { className: 'mys-plan-head' },
        profiles.length > 1 ? h('div', { className: 'mys-roster-tools' },
          h('select', { className: 'mys-input', 'aria-label': t('rosterServer'), disabled: locked, value: uid, onChange: e => choose(e.target.value) },
            h('option', { value: '', disabled: true }, t('rosterChoose')),
            profiles.map(p => h('option', { key: p.uid, value: p.uid }, label(p)))))
          : h('div', { className: 'mys-card-desc' }, profiles.length ? label(profiles[0]) : t('rosterIntro')),
        h('div', { className: 'mys-roster-tools' },
          h(Button, { variant: snapshot?.cursor ? 'outline' : 'primary', onClick: sync, disabled: locked || running || (profiles.length > 1 && !uid) }, t(busy === 'sync' ? 'rosterBusy' : snapshot ? 'gsUpdate' : 'rosterSync')),
          busy === 'details' ? h(Button, { onClick: stopDetails }, t('gsStop')) :
            h(Button, { variant: snapshot?.cursor ? 'primary' : 'outline', onClick: () => loadDetails(), disabled: locked || running || !snapshot?.cursor }, t(snapshot?.more ? 'gsContinue' : snapshot ? 'gsUpdateDetails' : 'gsSync')))),
        restoring ? h('div', { role: 'status', className: 'mys-card-desc' }, t('gsRestore')) : null,
        busy === 'finish' ? h('div', { role: 'status' }, t('gsSaving')) : null,
        snapshot?.pending ? h('div', { role: 'status', className: 'mys-card-desc' }, fill(t('gsRound'), { n: snapshot.pending.size, total: characters.length })) : null,
        busy === 'details' ? h('div', { role: 'status' }, t('gsEditing')) : null,
        running && !locked ? h('div', { role: 'status', className: 'mys-card-desc' }, t('rosterWait')) : null,
        busy === 'solve' ? h('div', { role: 'status', className: 'mys-card-desc' }, t('rosterChecking')) : null,
        challenge ? h('section', { className: 'mys-banner', 'data-tone': 'warn', 'aria-labelledby': 'mys-roster-verify' },
          h('strong', { id: 'mys-roster-verify' }, t(challenge.forDetails ? 'gsVerifyTitle' : 'rosterVerifyTitle')),
          h('div', { role: 'status' }, t(widgetFailed ? 'communityVerifyWidgetFailed' : challenge.forDetails ? 'gsVerifyDetail' : 'rosterVerifyHint')),
          widgetFailed ? null : h(CaptchaFrame, { key: challenge.challengeId, t, challenge,
            onResult: (id, result) => answer(id, 'solve', result),
            onError: () => Date.now() >= challenge.expiresAt ? expire(challenge.challengeId) : setWidgetFailed(true) }),
          h('div', { className: 'mys-banner-actions' },
            widgetFailed ? h(Button, { size: 'sm', onClick: () => setWidgetFailed(false) }, t('communityVerifyReload')) : null,
            h(Button, { size: 'sm', onClick: () => answer(challenge.challengeId, 'cancel') }, t('communityVerifyCancel')))) : null,
        issue ? h('div', { role: 'status', className: 'mys-banner', 'data-tone': 'warn' },
          h('span', null, t(issue.key), issue.retcode != null ? ` (retcode: ${issue.retcode})` : null),
          issue.key === 'rosterExpired' ? h(Button, { size: 'sm', onClick: startLogin }, t('relogin')) : null) : null,
        snapshot?.unsaved ? h('div', { className: 'mys-banner', 'data-tone': 'warn', role: 'status' }, t('gsUnsaved')) : null,
        snapshot ? h('div', { className: 'mys-plan-head mys-card-desc', role: 'status' },
          !snapshot.rosterId && !snapshot.unsaved ? h('span', { className: 'mys-tag' }, t('gsLocal')) : null,
          fill(t('rosterTime'), { at: formatTime(snapshot.syncedAt) }),
          characters.length ? h('span', null, snapshot.previous ? t('gsPrevious') + ' · ' : '', fill(t('gsProgress'), { n: snapshot.details?.size ?? 0, total: characters.length }),
            snapshot.detailTime ? ` · ${formatTime(snapshot.detailTime)}` : null) : null,
          page === 'gsCharacters' ? fill(t('rosterCount'), { shown: shown.length, total: characters.length }) : null) : null,
        snapshot && !snapshot.cursor && characters.length > 0 ? h('div', { className: 'mys-card-desc' }, t('gsRefreshHint')) : null,
        details && details.size < characters.length ? h('div', { className: 'mys-card-desc' }, t('gsPartial')) : null,
        h(WishPanel, { key: snapshot?.rosterId ?? uid, visible: page === 'gsWishes', accountRevision, snapshot, bound: profiles.find(p => p.uid === uid), t, locked }),
        page === 'gsWishes' ? null : !snapshot ? h('div', { className: 'mys-gs-block' }, t('gsStep')) : !characters.length ? t('rosterEmpty') :
        page === 'gsOverview' ? gameOverview(t, snapshot, filters => { resetFilters(filters); setPage('gsCharacters') }) :
        page === 'gsWeapons' || page === 'gsArtifacts' ? equipmentView(t, page === 'gsWeapons', characters, details, gearFilters, setGearFilters, openHero) :
        page !== 'gsCharacters' ? null : h(React.Fragment, null,
          h('div', { className: 'mys-roster-tools' },
            h('input', { className: 'mys-input', type: 'search', 'aria-label': t('rosterSearch'), placeholder: t('rosterSearch'), value: search, onChange: e => setSearch(e.target.value) }),
            gameSelect(t('rosterFilter'), element, [['', t('rosterAll')], ...gsElements.map(k => [k, t(`roster${k}`)])], setElement),
            gameSelect(t('gsRarity'), rarity, [['', t('gsAllStars')], ['5', '5★'], ['4', '4★']], setRarity),
            gameSelect(t('gsLevel'), level, [['', t('gsAllLevels')], ...gsLevels], setLevel),
            gameSelect(t('gsSort'), sort, [['', t('gsOrder')], ['level', t('gsByLevel')], ['rarity', t('gsByStar')], ['friendship', t('gsByFriend')]], setSort)),
          shown.length === 0 ? h('p', { className: 'mys-empty' }, t(characters.length ? 'rosterNothing' : 'rosterEmpty')) :
            h('div', { ref: detailSection, className: hero ? 'mys-gs-split' : undefined },
              h('div', { className: 'mys-roster-grid' }, shown.map(c => h('button', { key: c.id, type: 'button', className: 'mys-character', 'data-stars': c.rarity,
                'aria-pressed': c.id === hero?.id, onClick: () => setFocus(c.id) }, gameIcon(c),
              h('span', { className: 'mys-character-info' },
                h('strong', null, c.name, c.element ? h('span', { className: 'mys-tag' }, t(`roster${c.element}`)) : null),
                h('span', null, [c.level != null ? `Lv. ${c.level}` : null, stat('rosterStars', c.rarity)].filter(Boolean).join(' · ')),
                h('span', null, [stat('rosterCons', c.constellation), stat('rosterFriend', c.friendship)].filter(Boolean).join(' · ')))))),
              hero ? characterDetail(t, hero, details?.get(hero.id), () => setFocus(null)) : null)))
    }

    function Section({ t, __status }) {
      const [notice, setNotice] = useState(null)
      const [busy, setBusy] = useState({ verify: false, refresh: false })
      const [verifyInfo, setVerifyInfo] = useState(null)
      const [deleteRevision, setDeleteRevision] = useState(null)
      const [showRoster, setShowRoster] = useState(false)
      const [guestPage, setGuestPage] = useState('gsOverview')
      const [cleanupWarnings, setCleanupWarnings] = useState([])
      const settingsRef = useRef(null)
      const accountRef = useRef(null)
      const panel = useCheckinPanel(__status)
      const { status, error, draft, runIssue, targets, runBlocked, canEdit, saveFeedback } = panel.view()
      const { refresh, patchDraft, runNow, accountConfirmed } = panel
      const deleteArmed = validRevision(deleteRevision) && status?.accountRevision === deleteRevision
      const loginFlow = useMysLogin({ t, accountConfirmed, onNotice: setNotice })

      useEffect(() => {
        if (notice === null) return undefined
        const timer = setTimeout(() => setNotice(null), 2600)
        return () => clearTimeout(timer)
      }, [notice])

      // A stray click on "delete" must not wipe the session: disarm after 6 s.
      useEffect(() => {
        if (!deleteArmed) return undefined
        const timer = setTimeout(() => setDeleteRevision(null), 6000)
        return () => clearTimeout(timer)
      }, [deleteArmed])

      const logout = useCallback(async () => {
        try {
          const data = await postJson('logout', { accountRevision: deleteRevision })
          setVerifyInfo(null)
          setCleanupWarnings([data?.rosterWarning && 'gsRemaining', data?.wishesWarning && 'wishRemaining'].filter(Boolean))
          setNotice(t('loginDeleted'))
          accountConfirmed(data?.status)
        } catch (failure) {
          setNotice(fill(t('saveFailed'), { message: String(failure?.message ?? failure) }))
        }
      }, [accountConfirmed, deleteRevision, t])

      const deleteLogin = useCallback(() => {
        if (!deleteArmed) {
          setDeleteRevision(status?.accountRevision)
          return
        }
        setDeleteRevision(null)
        void logout()
      }, [deleteArmed, logout, status?.accountRevision])

      const refreshCredentials = useCallback(async () => {
        setBusy((current) => ({ ...current, refresh: true }))
        try {
          await callJson('refresh', { method: 'POST', body: '{}' })
          setNotice(t('saveOk'))
          void refresh()
        } catch (failure) {
          setNotice(fill(t('saveFailed'), { message: String(failure?.message ?? failure) }))
        } finally {
          setBusy((current) => ({ ...current, refresh: false }))
        }
      }, [refresh, t])

      const verify = useCallback(async () => {
        setBusy((current) => ({ ...current, verify: true }))
        try {
          const data = await callJson('verify', { method: 'POST', body: '{}' })
          setVerifyInfo(data)
        } catch (failure) {
          setVerifyInfo({ reachable: false, message: String(failure?.message ?? failure) })
        } finally {
          setBusy((current) => ({ ...current, verify: false }))
        }
      }, [t])

      const config = draft
      const games = status?.games ?? []
      const gameZone = status?.timezone ?? status?.config?.timezone ?? COMMUNITY_ZONE
      const lastResult = status?.lastResult ?? null
      const lastError = status?.lastError ?? null
      const gameResults = lastResult?.results ?? []
      const eligibleResults = gameResults.filter((item) => item.outcome !== 'no-role')
      const completedResults = eligibleResults.filter((item) => item.outcome === 'signed' || item.outcome === 'already').length

      if (error === 'host-missing') {
        return h('div', { className: 'mys-page' },
          h('header', { className: 'mys-page-head' },
            h('h1', { className: 'mys-page-title' }, t('taskPanelTitle'))),
          h('div', { className: 'mys-banner', 'data-tone': 'error' }, t('hostMissing')))
      }

      const banner = lastError === null ? null : (() => {
        const code = lastError.code
        if (code === 'LOGIN_EXPIRED') {
          return h('div', { className: 'mys-banner', 'data-tone': 'error' },
            h('div', null, t('bannerExpired')),
            h('div', { className: 'mys-hint' }, String(lastError.message ?? '')))
        }
        if (gameCaptcha(code)) {
          return h('div', { className: 'mys-banner', 'data-tone': 'warn' },
            h('div', null, t('bannerCaptcha')),
            h('div', { className: 'mys-hint' }, String(lastError.message ?? '')))
        }
        return h('div', { className: 'mys-banner', 'data-tone': 'warn' },
          h('div', null, t('bannerRun')),
          h('div', { className: 'mys-hint' }, String(lastError.message ?? '')))
      })()

      const login = status?.login ?? { state: 'anonymous' }
      const plan = status?.schedule ?? {}
      const targetText = plan.targetAt === null || plan.targetAt === undefined ? null : formatTarget(plan.targetAt, status?.timezone ?? 'Asia/Shanghai')
      const reasonKey = plan.reason === 'missed' ? 'reasonMissed' : plan.reason === 'inside' ? 'reasonInside' : plan.reason === 'done-today' ? 'reasonDoneToday' : plan.reason === 'passed' ? 'reasonPassed' : 'reasonWindow'

      const enabled = config?.enabled === true
      const verifyValid = verifyInfo?.reachable === true && verifyInfo?.sessionValid === true
      const loginLabel = t(login.state === 'active' ? 'stateActive' : login.state === 'expired' ? 'stateExpired' : 'stateAnonymous')
      const reloginNeeded = login.state === 'expired' || lastError?.code === 'LOGIN_EXPIRED'
      const needsStoken = login.state === 'active' && login.hasStoken === false
      const communityRepair = login.state !== 'anonymous' && status?.community?.capability?.available === false
      const loginAction = reloginNeeded ? 'relogin' : needsStoken ? 'upgradeLogin' : login.state === 'anonymous' ? 'login' : null
      const projectsText = config === null ? '' : [
        fill(t('gamesCount'), { count: Object.values(config.games ?? {}).filter((value) => value === true).length }),
        config?.community?.enabled === true ? t('dabieye') : null,
      ].filter(Boolean).join(' · ')
      const scheduleText = config === null ? null
        : !enabled ? t('taskStatePaused')
          : login.state === 'anonymous' ? t('scheduleLogin')
            : reloginNeeded ? t('stateExpired')
              : targets.gameIds.length === 0 && !targets.dabieye ? t('scheduleNoTargets')
                : targetText === null ? t('scheduleUnplanned') : `${t('nextRun')} ${targetText}（${t(reasonKey)}）`
      const viewTargets = () => h(Button, { size: 'sm', 'aria-controls': 'mys-settings', onClick: () => settingsRef.current?.focus() }, t('showTargets'))
      const balanceText = coinSummary(t, status?.community ?? {})

      return h('div', { className: 'mys-page' },
        h('header', { className: 'mys-page-head' },
          h('h1', { className: 'mys-page-title' }, h(GameIcon, { id: 'dabieye' }), t('taskPanelTitle')),
          h('div', { className: 'mys-switcher' },
            h(Button, { size: 'sm', 'aria-pressed': !showRoster, onClick: () => setShowRoster(false) }, t('checkinTab')),
            h(Button, { size: 'sm', 'aria-pressed': showRoster, onClick: () => setShowRoster(true) }, t('rosterTab'))),
          !showRoster && projectsText ? h('span', { className: 'mys-record-meta' }, projectsText) : null),

        h('div', { className: 'mys-overview' },
          h('div', { className: 'mys-account' },
            h('span', { className: 'mys-avatar', 'aria-hidden': true },
              login.accountName ? Array.from(login.accountName)[0] : h('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 },
                h('circle', { cx: 12, cy: 8, r: 4 }), h('path', { d: 'M4 21a8 7 0 0 1 16 0' })),
              login.avatar ? h('img', { src: login.avatar, alt: '', key: login.avatar, onError: (event) => { event.currentTarget.hidden = true } }) : null),
            h('span', { className: 'mys-account-name' }, login.accountName || t('account')),
            status === null ? null : h('span', {
              className: 'mys-tag', 'data-tone': login.state === 'active' ? 'ok' : login.state === 'expired' ? 'error' : '',
            }, loginLabel),
            status !== null && loginAction !== null
              ? h(Button, { size: 'sm', onClick: loginFlow.startLogin, disabled: loginFlow.busy }, t(loginFlow.busy ? 'smsBusy' : loginAction)) : null),
          status !== null && login.state !== 'anonymous' ? h('div', { className: 'mys-coins' },
            h('svg', { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true },
              h('circle', { cx: 12, cy: 12, r: 9 }), h('path', { d: 'M12 7l4 5-4 5-4-5z' })),
            balanceText ?? t('communityNoBalance')) : null),

        error !== null ? h('div', { className: 'mys-banner', 'data-tone': 'error' }, fill(t('loadFailed'), { message: error })) : null,
        !showRoster && banner,
        notice !== null ? h('div', { className: 'mys-banner', 'data-tone': 'ok' }, notice) : null,
        cleanupWarnings.map(key => h('div', { key, className: 'mys-banner', 'data-tone': 'warn', role: 'alert' }, t(key))),

        showRoster && saveFeedback && saveFeedback !== 'saving' ? h('div', { className: 'mys-banner', role: 'status', 'data-tone': 'warn' },
          t(saveFeedback), h(Button, { size: 'sm', onClick: () => setShowRoster(false) }, t('checkinTab'))) : null,
        showRoster && status?.community?.captcha ? h('div', { className: 'mys-banner', 'data-tone': 'warn', role: 'status' },
          t('gsCommunity'), h(Button, { size: 'sm', onClick: () => setShowRoster(false) }, t('checkinTab'))) : null,
        login.state === 'active' && validRevision(status.accountRevision)
          ? h(GenshinRoster, { key: status.accountRevision, accountRevision: status.accountRevision, visible: showRoster, running: status.running, t, refresh, startLogin: loginFlow.startLogin })
          : showRoster && status ? h('div', { className: 'mys-page-section mys-gs' }, gameNav(t, guestPage, setGuestPage), t(guestPage), t('rosterLogin')) : null,
        showRoster ? null : h(React.Fragment, null,
        needsStoken ? h('div', { className: 'mys-banner', 'data-tone': 'warn' }, `${t('noStoken')}${t('noStokenHint')}`) : null,
        communityRepair ? h('div', { className: 'mys-row' },
          h('div', { className: 'mys-row-desc mys-row-label' }, t(status.community.capability.reason === 'missing-mid' ? 'communityMissingMid' : 'communityNoToken')),
          loginAction === null ? h(Button, { size: 'sm', onClick: loginFlow.startLogin, disabled: loginFlow.busy }, t('relogin')) : null) : null,

        h('div', { className: 'mys-page-section', id: 'mys-settings', ref: settingsRef, tabIndex: -1 },
          h(SettingsGroup, { title: t('projects'), desc: t('projectsDesc'), id: 'mys-targets' },
            h('div', { className: 'mys-choices' },
              games.map((game) => h('label', { className: 'mys-row', key: game.id },
                h(GameIcon, { id: game.id }),
                h('span', { className: 'mys-row-label' },
                  h('span', { className: 'mys-row-title' }, game.label),
                  h('span', { className: 'mys-row-desc' },
                    game.role == null ? t('notQueried')
                      : typeof game.role === 'object' ? `${game.role.nickname ?? ''} ${game.role.uid ?? ''} ${game.role.regionName ?? ''}`.trim()
                        : t('noRole'))),
                h('input', {
                  type: 'checkbox',
                  checked: config?.games?.[game.id] === true,
                  disabled: config === null,
                  'aria-label': game.label,
                  onChange: (event) => patchDraft((next) => { next.games[game.id] = event.target.checked; return next }),
                }))),
              h('label', { className: 'mys-row', 'data-community': true },
                h(GameIcon, { id: 'dabieye' }),
                h('span', { className: 'mys-row-label' },
                  h('span', { className: 'mys-row-title' }, t('dabieye')),
                  h('span', { className: 'mys-row-desc' }, t('dabieyeDesc'))),
                h('input', {
                  type: 'checkbox',
                  checked: config?.community?.enabled === true,
                  disabled: config === null,
                  'aria-label': t('dabieye'),
                  onChange: (event) => patchDraft((next) => { next.community.enabled = event.target.checked; return next }),
                }))))),

        h('section', { className: 'mys-page-section', 'aria-labelledby': 'mys-plan-title' },
          h('div', { className: 'mys-plan-head' },
            h('h2', { id: 'mys-plan-title' }, t('planTitle')),
            h('div', { className: 'mys-schedule-inline' },
              h('label', { htmlFor: 'mys-auto-switch' }, t('auto')),
              h(Switch, {
                id: 'mys-auto-switch', checked: enabled, label: t('enabled'), disabled: !canEdit,
                onChange: (value) => patchDraft((next) => { next.enabled = value; return next }),
              }))),
          h('div', { className: 'mys-plan-grid' },
            h('div', { className: 'mys-list' },
              h('div', { className: 'mys-row-title' }, t('windows')),
              h('div', { className: 'mys-row-desc' }, t('windowsDesc')),
              (config?.windows ?? []).map((window, index) => h('div', { className: 'mys-window', key: `w${index}` },
                h('input', {
                  className: 'mys-time',
                  type: 'time',
                  disabled: !canEdit,
                  value: window.start,
                  'aria-label': fill(t('startTime'), { index: index + 1 }),
                  onChange: (event) => patchDraft((next) => {
                    const value = event.target.value
                    const startMin = clockToMinutes(value)
                    const endMin = clockToMinutes(next.windows[index].end)
                    next.windows[index].start = value
                    // Keep the window valid while the user is still typing: an end
                    // at or before the start snaps to a one-minute window.
                    if (startMin !== null && (endMin === null || endMin <= startMin)) {
                      next.windows[index].end = minutesToClock(Math.min(1439, startMin + 1))
                    }
                    return next
                  }),
                }),
                h('span', { className: 'mys-meta' }, '—'),
                h('input', {
                  className: 'mys-time',
                  type: 'time',
                  disabled: !canEdit,
                  value: window.end,
                  'aria-label': fill(t('endTime'), { index: index + 1 }),
                  onChange: (event) => patchDraft((next) => {
                    const value = event.target.value
                    const startMin = clockToMinutes(next.windows[index].start)
                    const endMin = clockToMinutes(value)
                    next.windows[index].end = endMin !== null && startMin !== null && endMin <= startMin
                      ? minutesToClock(startMin + 1)
                      : value
                    return next
                  }),
                }),
                h(Button, {
                  variant: 'danger',
                  size: 'sm',
                  disabled: !canEdit || (config?.windows ?? []).length <= 1,
                  onClick: () => patchDraft((next) => {
                    if (next.windows.length > 1) next.windows.splice(index, 1)
                    return next
                  }),
                }, t('remove')))),

              h('div', { className: 'mys-actions' },
                h(Button, {
                  size: 'sm',
                  disabled: !canEdit || (config?.windows ?? []).length >= 4,
                  onClick: () => patchDraft((next) => {
                    if (next.windows.length >= 4) return next
                    const last = next.windows[next.windows.length - 1] ?? { start: '18:00', end: '18:30' }
                    const lastStart = clockToMinutes(last.start) ?? 1080
                    const lastEnd = clockToMinutes(last.end) ?? lastStart + 30
                    const span = Math.min(120, Math.max(1, lastEnd - lastStart))
                    // Offset the new window so it is immediately usable; duplicate
                    // times are allowed, this is only a convenience.
                    let start = lastStart + 60
                    if (start + span > 1439) start = 1439 - span
                    next.windows.push({ start: minutesToClock(start), end: minutesToClock(start + span) })
                    return next
                  }),
                }, t('addWindow')))),
            h('div', { className: 'mys-row' },
              h('div', { className: 'mys-row-label' },
                h('div', { className: 'mys-row-title' }, t('runWhenMissed')),
                h('div', { className: 'mys-row-desc' }, t('runWhenMissedDesc'))),
              h(Switch, {
                checked: config?.runWhenMissed === true,
                label: t('runWhenMissed'),
                disabled: !canEdit,
                onChange: (value) => patchDraft((next) => { next.runWhenMissed = value; return next }),
              }))),
          h('div', { className: 'mys-plan-footer' },
            h('div', { className: 'mys-list' },
              scheduleText === null ? null : h('span', { className: 'mys-record-meta' }, scheduleText),
              h('div', { id: 'mys-run-hint', role: 'status', className: 'mys-hint', hidden: runBlocked === null || runBlocked === saveFeedback }, runBlocked === null || runBlocked === saveFeedback ? '' : t(runBlocked)),
              runBlocked === 'noTargets' ? h('div', { className: 'mys-actions' }, viewTargets()) : null),
            h(Button, {
              variant: 'primary',
              disabled: runBlocked !== null,
              'aria-busy': runBlocked === 'runBusy',
              'aria-describedby': saveFeedback !== null ? 'mys-save-status' : runBlocked !== null ? 'mys-run-hint' : undefined,
              onClick: () => runNow(targets),
            }, runBlocked === 'runBusy' ? t('running') : t('runNow'))),

          h('div', { id: 'mys-save-status', role: 'status', 'aria-label': t('saveFeedback'), className: 'mys-banner', 'data-tone': saveFeedback === 'saving' ? undefined : 'warn', hidden: saveFeedback === null },
            saveFeedback === null ? '' : t(saveFeedback),
            saveFeedback !== null && saveFeedback !== 'saving' && canEdit
              ? h('div', { className: 'mys-banner-actions' }, viewTargets(), h(Button, { size: 'sm', onClick: panel.acceptSaved }, t('useSaved'))) : null),
          runIssue !== null ? h('div', { className: 'mys-banner', 'data-tone': 'warn' },
            h('div', { role: 'status' }, t(runIssue)),
            runIssue === 'targetsChanged' || runIssue === 'staleTargets' ? h('div', { className: 'mys-banner-actions' }, viewTargets())
              : runIssue === 'accountChanged' ? h('div', { className: 'mys-banner-actions' },
                  h(Button, { size: 'sm', 'aria-controls': 'mys-account-details', onClick: () => revealDisclosure(accountRef) }, t('showAccount'))) : null) : null),

        h('div', { className: 'mys-page-section' },
          status?.community?.captcha ? h(CommunityCaptcha, { key: status.community.captcha.challengeId, t, challenge: status.community.captcha, refresh }) : null,
          h('div', { className: 'mys-record-head' },
            h('h2', { id: 'mys-results-heading' }, t('runTitle')),
            lastResult === null ? null : h('span', { className: 'mys-record-meta' },
              fill(t('runGameSummary'), { summary: [
                eligibleResults.length === 0 ? null : fill(t('gameRecordSummary'), { done: completedResults, total: eligibleResults.length }),
                recordTime(lastResult, gameZone, lastResult.date, t),
                `${t('runAuto')}：${lastResult.reason === 'schedule' ? t('yes') : t('no')}`,
              ].filter(Boolean).join(' · ') }))),
          h('table', { className: 'mys-game-table', 'aria-labelledby': 'mys-results-heading' },
            h('thead', null, h('tr', null,
              h('th', { scope: 'col' }, t('colTarget')),
              h('th', { scope: 'col' }, t('colStatus')),
              h('th', { scope: 'col' }, t('colRewardOrNote')))),
            h('tbody', null,
              gameResults.length === 0
                ? h('tr', null, h('td', { colSpan: 3, className: 'mys-empty' }, t(lastResult === null ? 'noResult' : 'outcomeSkipped')))
                : gameResults.map((item, index) => h('tr', { key: `${item.game}-${index}` },
                    h('th', { scope: 'row' }, h(GameIcon, { id: item.game }), item.label ?? item.game,
                      item.uid || typeof item.totalDays === 'number' ? h('small', { className: 'mys-game-meta' }, [
                        item.uid ? `UID ${item.uid}` : null,
                        typeof item.totalDays === 'number' ? `${t('colTotal')} ${item.totalDays}/25` : null,
                      ].filter(Boolean).join(' · ')) : null),
                    h('td', null, h('span', { className: 'mys-status', 'data-outcome': item.outcome }, t(OUTCOME_KEY[item.outcome] ?? 'outcomeError'))),
                    h('td', null, awardsText(item.awards)))),
              h(CommunityResults, { t, community: status?.community }))),
          lastResult !== null && status?.community?.lastResult ? h('div', { className: 'mys-record-meta' }, t('recordNote')) : null),

        h('details', { className: 'mys-disclosure' },
          h('summary', null, t('advanced')),
          h('div', { className: 'mys-grid' },
            h('label', { className: 'mys-field' }, t('timezone'),
              h('input', {
                className: 'mys-input',
                disabled: !canEdit,
                value: draft?.timezone ?? '',
                onChange: (event) => patchDraft((next) => { next.timezone = event.target.value; return next }),
              })),
            h('label', { className: 'mys-field' }, t('appVersion'),
              h('input', {
                className: 'mys-input',
                disabled: !canEdit,
                value: draft?.client?.appVersion ?? '',
                onChange: (event) => patchDraft((next) => { next.client.appVersion = event.target.value; return next }),
              })),
            h('label', { className: 'mys-field' }, t('salt'),
              h('input', {
                className: 'mys-input',
                disabled: !canEdit,
                value: draft?.client?.salt ?? '',
                onChange: (event) => patchDraft((next) => { next.client.salt = event.target.value; return next }),
              })),
            h('label', { className: 'mys-field' }, `${t('gap')} · ${t('gapMin')}`,
              h('input', {
                className: 'mys-input',
                disabled: !canEdit,
                type: 'number',
                min: 1,
                max: 60,
                value: Math.round((draft?.gapMs?.min ?? 2000) / 1000),
                onChange: (event) => patchDraft((next) => { next.gapMs.min = Math.max(1, Number(event.target.value) || 1) * 1000; return next }),
              })),
            h('label', { className: 'mys-field' }, `${t('gap')} · ${t('gapMax')}`,
              h('input', {
                className: 'mys-input',
                disabled: !canEdit,
                type: 'number',
                min: 1,
                max: 120,
                value: Math.round((draft?.gapMs?.max ?? 8000) / 1000),
                onChange: (event) => patchDraft((next) => { next.gapMs.max = Math.max(1, Number(event.target.value) || 1) * 1000; return next }),
              })),
            h('label', { className: 'mys-field' }, `${t('retry')} · ${t('retryAttempts')}`,
              h('input', {
                className: 'mys-input',
                disabled: !canEdit,
                type: 'number',
                min: 0,
                max: 3,
                value: draft?.retry?.attempts ?? 1,
                onChange: (event) => patchDraft((next) => { next.retry.attempts = Number(event.target.value) || 0; return next }),
              })),
            h('label', { className: 'mys-field' }, `${t('retry')} · ${t('retryDelay')}`,
              h('input', {
                className: 'mys-input',
                disabled: !canEdit,
                type: 'number',
                min: 10,
                max: 900,
                value: Math.round((draft?.retry?.delayMs ?? 60000) / 1000),
                onChange: (event) => patchDraft((next) => { next.retry.delayMs = Math.max(10, Number(event.target.value) || 60) * 1000; return next }),
              })),
            h('div', { className: 'mys-hint' }, t('appVersionDesc')))),

        h('details', { className: 'mys-disclosure', id: 'mys-account-details', ref: accountRef },
          h('summary', null, t('accountDetails')),
          h('div', { className: 'mys-disclosure-body' },
            h(SettingsGroup, { title: t('account'), desc: t('accountDesc') },
              h(SendDiagnostic, { t, value: loginFlow.sendDiagnostic }),
              login.uid ? h('div', { className: 'mys-meta' }, `${t('uid')} ${login.uid}`) : null,
              login.state !== 'anonymous' ? h('div', { className: 'mys-meta' },
                [login.loginAt ? `${t('loginAt')} ${formatTime(login.loginAt)}` : null,
                  `${t('lastRefresh')} ${login.lastRefreshAt ? formatTime(login.lastRefreshAt) : t('never')}`].filter(Boolean).join(' · ')) : null,
              h('div', { className: 'mys-actions' },
                login.state === 'active' && !needsStoken
                  ? h(Button, { onClick: refreshCredentials, disabled: busy.refresh }, busy.refresh ? t('refreshing') : t('refresh')) : null,
                login.state !== 'anonymous'
                  ? h(React.Fragment, null, deleteArmed ? h('span', { role: 'alert' }, t('wishWarn')) : null,
                    h(Button, { variant: 'danger', onClick: deleteLogin }, deleteArmed ? t('deleteConfirm') : t('deleteLogin'))) : null),
              h('div', { className: 'mys-actions' },
                h(Button, { onClick: verify, disabled: busy.verify }, busy.verify ? t('verifying') : t('verify'))),
              verifyInfo === null ? null : h('div', {
                className: 'mys-banner',
                role: 'status',
                'data-tone': verifyValid ? 'ok' : verifyInfo.reachable === null ? undefined : 'warn',
              }, verifyInfo.reachable === false
                ? fill(t('verifyFail'), { message: verifyInfo.message })
                : verifyInfo.reachable === null
                  ? t('verifyAnon')
                  : verifyValid ? fill(t('verifyOk'), { ms: verifyInfo.elapsedMs ?? 0 })
                    : verifyInfo.reachable === true && verifyInfo.sessionValid === false
                      ? fill(t('verifyInvalid'), { message: verifyInfo.message ?? '—' }) : t('verifyUnavailable'))),
            h(SettingsGroup, { title: t('logs'), id: 'mys-log-group' },
               h(CoinSnapshot, { t, balance: status?.community?.balance, balanceError: status?.community?.balanceError }),
              (status?.logs ?? []).length === 0
                ? h('div', { className: 'mys-empty' }, t('logsEmpty'))
                : h('div', { className: 'mys-logs' }, (status?.logs ?? []).slice().reverse().map((entry, index) => h('div', {
                    className: 'mys-log',
                    'data-level': entry.level,
                    key: `${entry.at}-${index}`,
                  },
                  h('span', { className: 'mys-log-time' }, shortTime(entry.at)),
                  h('span', { className: 'mys-log-text' }, entry.message))))),
            h(SettingsGroup, { title: t('riskTitle') },
              h('div', { className: 'mys-hint' }, t('riskList')))))),

        loginFlow.session === null ? null : h(SmsDialog, { t, session: loginFlow.session, controller: loginFlow.controller }))
    }

    /** Sidebar rail icon for the task panel. */
    function PanelIcon({ size }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        'aria-hidden': true,
      },
      h('circle', { cx: 12, cy: 12, r: 8.25, strokeWidth: 1.5 }),
      h('path', { d: 'M8.2 12.2l2.5 2.5 5.1-5.2', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'mys-checkin: dictionaries')

        ctx.effect(() => {
          const tag = document.createElement('style')
          tag.dataset.plugin = PLUGIN_ID
          tag.dataset.pluginCss = `${PLUGIN_ID}/settings.css`
          tag.textContent = CSS
          document.head.appendChild(tag)
          return () => tag.remove()
        }, 'mys-checkin: settings styles')

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'mys-checkin-status',
          order: 20,
        }, (props) => h(OverlayBadge, { ...props, t })))

        // Everything lives in the sidebar task panel; DSH Settings keeps no
        // section of its own for this plugin.
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'mys-checkin',
          order: 11,
          locale: NS,
          label: () => t('panel'),
        }, PanelIcon))

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'mys-checkin',
          locale: NS,
        }, Section))
      },
    }
  },
})
