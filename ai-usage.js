/* 后台与抽屉共用的用量口径。按浏览器本地日聚合，只保留最近 30 天。 */
const PickcatUsage = (() => {
    const key = 'pickcat_ai_usage_v1';
    const features = {
        chat: '聊天', summary: '手动总结', auto: '自动总结',
        polish: '全文润色', markdown: 'Markdown 检查',
        selection: '选区润色', correction: '选区纠错', other: '其他'
    };
    const format = new Intl.NumberFormat('zh-CN');
    function dateKey(date) {
        const pad = n => String(n).padStart(2, '0');
        return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
    }
    function dates(days, now) {
        return Array.from({ length: days }, (_, index) =>
            dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + index + 1 - days, 12)));
    }
    function count(n) {
        return Number.isSafeInteger(n) && n >= 0 ? n : null;
    }
    function normalize(raw) {
        if (!raw) return null;
        const input = count(raw.prompt_tokens) ?? count(raw.input_tokens);
        const output = count(raw.completion_tokens) ?? count(raw.output_tokens);
        const total = count(raw.total_tokens) ?? (input != null && output != null ? input + output : null);
        return total == null ? null : { in: input, out: output, total };
    }
    function empty() {
        return { total: 0, in: 0, out: 0, calls: 0, missing: 0, unsplit: 0 };
    }
    function add(group, row) {
        for (const name of Object.keys(empty())) group[name] += count(row[name]) ?? 0;
        return group;
    }
    function record(data, now, feature, model, usage) {
        const days = dates(30, now);
        const next = {};
        for (const day of days) {
            if (Array.isArray(data?.[day])) next[day] = data[day];
        }
        const rows = next[days[29]] ??= [];
        const type = Object.hasOwn(features, feature) ? feature : 'other';
        const name = String(model || '未知模型').slice(0, 80);
        let row = rows.find(r => r.feature === type && r.model === name);
        if (!row) {
            row = { feature: type, model: name, ...empty() };
            rows.push(row);
        }
        row.calls++;
        if (!usage) row.missing++;
        else {
            row.total += usage.total;
            if (usage.in == null || usage.out == null) row.unsplit++;
            else {
                row.in += usage.in;
                row.out += usage.out;
            }
        }
        return next;
    }
    function summarize(data, days, now = new Date()) {
        const totals = empty(), byType = new Map(), byModel = new Map();
        function group(map, name, row) {
            if (!map.has(name)) map.set(name, { name, ...empty() });
            add(map.get(name), row);
        }
        const timeline = dates(days, now).map(date => {
            const point = { date, ...empty() };
            for (const row of data?.[date] || []) {
                add(totals, row);
                add(point, row);
                group(byType, features[row.feature] || features.other, row);
                group(byModel, row.model, row);
            }
            return point;
        });
        const rank = map => [...map.values()].sort((a, b) => b.total - a.total || b.calls - a.calls);
        return { totals, timeline, byType: rank(byType), byModel: rank(byModel) };
    }
    return { key, normalize, record, summarize, dateKey, number: n => format.format(n) };
})();
