'use strict';
// 図に反映できていない項目の一覧(文章)。この data/ 配下は CC BY 4.0(licenses/CC-BY-4.0.txt)。
// status: 追加予定(確実に入れる) / 検討中 / 追々(進め方は決まっていて、順に足す)
(function () {
  const pending = {
    repo: 'fortegp05/what_is_swe',
    items: [
      { id: 'more-details', title: '設計・開発以外の工程の詳細', status: '追々', note: '要件に落とす、テスト、リリースなど。詳細を足した工程には「＋」が付きます。' },
      { id: 'frame-domain', title: 'フレームの軸: 業界(ドメイン)', status: '追加予定', note: '医療など。観点の重さ(例: ガバナンスに医療機器の規制が乗る)を切り替える想定です。' },
      { id: 'frame-b2c-b2b', title: 'フレームの軸: toC / toB', status: '検討中', note: 'フレームにするか、ほかの軸の一部にするかを検討しています。' },
      { id: 'b2b-business', title: 'toB: 業務を書けるエリア', status: '検討中', note: '' },
      { id: 'weight', title: '観点の重さの切り替え', status: '追加予定', note: '業界などのフレームを選ぶと、観点の目立ち方が変わる想定です。' },
      { id: 'platform-layer', title: '基盤レイヤー(インフラ・プラットフォーム・DevOps)', status: '検討中', note: '開発者の下に置き、表示を切り替えられる形を考えています。' },
      { id: 'ai-component', title: '作るものの部品としてのAI', status: '検討中', note: '製品にAI機能を入れる場合の話です。いまの「AI活用」は、AIを使って作る側の話です。' },
      { id: 'qualifications', title: '資格との対応', status: '検討中', note: '' },
      { id: 'external-orgs', title: '外部組織(IPA、DASAなど)', status: '検討中', note: '' },
      { id: 'link-tools', title: '関連情報への連携(URLにラベルを付けて管理するツールとの連携)', status: '検討中', note: '観点をラベルにして、関連するURLを引ける形を考えています。' },
    ],
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = pending;
  else (self.SWE = self.SWE || {}).pending = pending;
})();
