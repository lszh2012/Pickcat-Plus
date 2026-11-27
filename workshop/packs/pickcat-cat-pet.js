/*
 * PICKCAT 小桌宠（重制版）
 * 原作：Helen.S（@Helencpu）的 pickcat-desktop-pet
 * 说明：原版是独立扩展、能往页面里塞一张浮动小猫图。工坊插件跑在沙盒里没有页面 DOM，
 *       所以这里按沙盒能给的能力重做一版：在帖子左下角加一颗「🐱 逗猫」按钮，
 *       点一下小猫会冒一句话，并按天记住它今天陪你玩了几次。
 * 依赖权限：ui-interaction（加按钮 / 弹提示）、storage（记住次数）
 */

const KEY = 'settings';

const LINES = [
    '喵～（蹭了蹭你的手）',
    '这只帖子看起来不错嘛。',
    '别卷了，歇会儿吧。',
    '我蹲在这里陪你逛，慢慢看。',
    '今天的你也辛苦啦。',
    '喵？（歪头）',
    '再点一下我就翻个身。',
    '有我在，没人能偷走你的注意力——大概。'
];

function todayKey() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
}

const saved = (await PickcatPlus.storage.get(KEY)) || {};

await PickcatPlus.addInteractionButton({ icon: '🐱', label: '逗猫' }, async () => {
    const now = (await PickcatPlus.storage.get(KEY)) || saved || {};
    const key = todayKey();
    const before = now.day === key ? Number(now.count) || 0 : 0;
    const count = before + 1;

    await PickcatPlus.storage.set(KEY, { day: key, count: count });

    const line = LINES[Math.floor(Math.random() * LINES.length)];
    await PickcatPlus.showToast('🐱 ' + line + '（今天第 ' + count + ' 次）');
});

PickcatPlus.log('小桌宠已就位');
