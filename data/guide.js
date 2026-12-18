'use strict';
// 全体図のデータ(文章)。この data/ 配下は CC BY 4.0(licenses/CC-BY-4.0.txt)。
// 工程・観点・つながりを足すときは、ここにデータを足す。図のコードは変えない。
(function () {
  const guide = {
    title: 'ソフトウェア開発の全体像(たたき台)',
    lead: '利用者・協働・開発者の3つのレイヤーに分け、価値がどう届き、学びがどう戻るかを一枚にしたたたき台です。' +
      '横串は対象に合わせて、人にかかるものはレーン左端(縦線の左)、複数の工程にかかるものは括弧、1つの工程にかかるものは箱の中のタグで示しています。' +
      '色ではなく形と文字で見分けられるようにしています。真ん中の協働レイヤーが回らないことが失敗の大きな原因、という仮説を置いています。',
    cols: 7,

    // フレームの軸。v1 は「進め方」の1軸だけ。軸を足すときは、ここへ足し、効く先(詳細など)のデータで axis を指定する。
    axes: [
      {
        id: 'approach', label: '進め方', defaultOption: 'planned',
        options: [
          { id: 'planned', label: '計画的に進める', hint: '例: 受託、規制のある領域' },
          { id: 'exploratory', label: '探索的に進める', hint: '例: 新規事業' },
        ],
        effect: 'v1 では、設計・開発の詳細が切り替わります。',
      },
    ],

    // 観点。forms は、図の中での表し方(人=レーン左端、括弧、タグ)。チェックボックスは観点ごとに1つ。
    viewpoints: [
      { id: 'priority', label: '優先順位を決める責任', forms: ['人'] },
      { id: 'purpose', label: '目的の明確化', forms: ['人'] },
      { id: 'dialogue', label: '対話・合意', forms: ['人'] },
      { id: 'qcd', label: 'QCDのトレードオフ', forms: ['人'] },
      { id: 'risk', label: 'リスク管理', forms: ['人'] },
      { id: 'decisions', label: '意思決定の記録', forms: ['人'] },
      { id: 'team', label: 'チームビルディング', forms: ['人', 'タグ'] },
      { id: 'ai', label: 'AI活用', forms: ['人'] },
      { id: 'governance', label: 'ガバナンス', forms: ['括弧', 'タグ'] },
      { id: 'security', label: 'セキュリティ', forms: ['括弧'] },
      { id: 'accessibility', label: 'アクセシビリティ', forms: ['タグ'] },
      { id: 'privacy', label: 'プライバシー', forms: ['タグ'] },
    ],

    layers: [
      {
        id: 'user', name: '利用者のレイヤー', sub: '使う人・お金を出す人',
        people: [
          { vp: 'priority', label: '優先順位を決める責任' },
          { vp: 'ai', label: 'AI活用' },
        ],
      },
      {
        id: 'collab', name: '協働のレイヤー', sub: '一緒に決める',
        people: [
          { vp: 'purpose', label: '目的の明確化' },
          { vp: 'dialogue', label: '対話・合意' },
        ],
      },
      {
        id: 'dev', name: '開発者のレイヤー', sub: '作る人',
        people: [
          { vp: 'qcd', label: 'QCDのトレードオフ' },
          { vp: 'risk', label: 'リスク管理' },
          { vp: 'decisions', label: '意思決定の記録' },
          { vp: 'team', label: 'チームビルディング' },
          { vp: 'ai', label: 'AI活用' },
        ],
      },
    ],

    // col は 1〜7。prev/next は、詳細ページの「前の工程|次の工程」。
    steps: [
      { id: 'pain', layer: 'user', col: 1, name: '困りごと・目的', sub: '何に困っている？' },
      { id: 'request', layer: 'user', col: 2, name: '要求', sub: 'こうしてほしい' },
      { id: 'use', layer: 'user', col: 6, name: '使う', sub: '価値を受け取る' },
      { id: 'outcome', layer: 'user', col: 7, name: '反応・成果', sub: '本当に役立った？' },

      { id: 'frame', layer: 'collab', col: 1, name: '課題を捉える', sub: 'ソフトで解く？', tags: ['governance'] },
      { id: 'requery', layer: 'collab', col: 2, name: '要求を問い直す', sub: '言いなりにしない' },
      { id: 'agree', layer: 'collab', col: 5, name: '評価基準の合意', sub: '何を満たせば良い？' },
      { id: 'retro', layer: 'collab', col: 7, name: '振り返り', sub: '次の仮説を立てる' },

      { id: 'spec', layer: 'dev', col: 3, name: '要件に落とす', sub: '満たす条件を決める' },
      { id: 'design-dev', layer: 'dev', col: 4, name: '設計・開発', sub: '作り方を決めて作る', tags: ['accessibility'], prev: 'spec', next: 'test' },
      { id: 'test', layer: 'dev', col: 5, name: 'テスト', sub: '合意した基準で検証', tags: ['accessibility'] },
      { id: 'release', layer: 'dev', col: 6, name: 'リリース', sub: '利用者に届ける' },
      { id: 'ops', layer: 'dev', col: 7, name: '運用・計測', sub: '使われ方を測る', tags: ['privacy'] },
    ],

    // side: top / bottom / left / right。route: straight(既定) / elbow(下→上で途中で横へ折れる) / loop-top / loop-bottom
    edges: [
      { id: 'e29', from: 'pain', to: 'request', fromSide: 'right', toSide: 'left' },
      { id: 'e31', from: 'use', to: 'outcome', fromSide: 'right', toSide: 'left' },
      { id: 'e23', from: 'frame', to: 'requery', fromSide: 'right', toSide: 'left' },
      { id: 'e24', from: 'requery', to: 'spec', fromSide: 'bottom', toSide: 'top', route: 'elbow' },
      { id: 'e25', from: 'spec', to: 'design-dev', fromSide: 'right', toSide: 'left' },
      { id: 'e26', from: 'design-dev', to: 'test', fromSide: 'right', toSide: 'left' },
      { id: 'e27', from: 'test', to: 'release', fromSide: 'right', toSide: 'left' },
      { id: 'e28', from: 'release', to: 'ops', fromSide: 'right', toSide: 'left' },
      { id: 'e32', from: 'pain', to: 'frame', fromSide: 'bottom', toSide: 'top', head: 'both' },
      { id: 'e33', from: 'request', to: 'requery', fromSide: 'bottom', toSide: 'top' },
      { id: 'e34', from: 'agree', to: 'test', fromSide: 'bottom', toSide: 'top', head: 'both' },
      { id: 'e35', from: 'release', to: 'use', fromSide: 'top', toSide: 'bottom' },
      { id: 'e36', from: 'outcome', to: 'retro', fromSide: 'bottom', toSide: 'top' },
      { id: 'e46', from: 'ops', to: 'retro', fromSide: 'top', toSide: 'bottom' },
      { id: 'e37', from: 'retro', to: 'frame', route: 'loop-bottom', dash: true, label: '↻ 学びが次の課題を生む' },
      { id: 'e38', from: 'retro', to: 'pain', route: 'loop-top', dash: true, label: '↻ 使って気づいた困りごと' },
    ],

    // 複数の工程にかかる観点(括弧)。from〜to の工程の列にまたがる。
    brackets: [
      { vp: 'governance', from: 'spec', to: 'ops', text: '法規制・AI利用のルールに沿って作り、届ける' },
      { vp: 'security', from: 'spec', to: 'ops', text: '非機能要件から運用まで守り続ける' },
    ],

    legend: [
      { form: 'tag', text: '1つの工程にかかる観点(箱の中のタグ)' },
      { form: 'bracket', text: '複数の工程にかかる観点(括弧)' },
      { form: 'people', text: '人にかかる観点(各レーンの左端、縦線より左)' },
      { form: 'plus', text: '＋ 付きの工程は開いて中身を見られる', textNarrow: '› 付きの工程は、タップすると詳細のページに移ります' },
    ],
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = guide;
  else (self.SWE = self.SWE || {}).guide = guide;
})();
