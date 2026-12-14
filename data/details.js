'use strict';
// 工程の詳細(ドリルダウン)のデータ(文章)。この data/ 配下は CC BY 4.0(licenses/CC-BY-4.0.txt)。
// 詳細を足すときは、工程の id(guide.js の steps)をキーにしてここへ足す。足した工程には自動で「＋」が付く。
// ai は「AI活用」の活用方法。draft: true の間は「下書き」と表示する(文言は確認中)。
(function () {
  const details = {
    'design-dev': {
      axis: 'approach', // frames の id は、この軸の options の id と同じにする
      intro: '全体像の「設計・開発」を開いた中身です。分け方は選んだフレーム(進め方)で変わるため、計画的な場合と探索的な場合で切り替えます。' +
        '箱の中の箇条書きはその工程のプラクティスで、チームづくりにも効くものには #チームビルディング のタグを付けています。',
      frames: [
        {
          id: 'planned', label: '計画的に進める場合', example: '例: 受託、規制のある領域',
          lane: [{ vp: 'team', label: 'チームビルディング' }],
          steps: [
            {
              name: '基本設計', sub: '外から見た仕様を決める',
              practices: [{ text: '設計レビュー' }, { text: '要件との突き合わせ' }],
              ai: [{ text: 'AIに設計案の選択肢と、要件との抜け漏れを挙げてもらう。採否は人が決める。' }],
            },
            {
              name: '機能設計', sub: '機能ごとの振る舞い',
              practices: [{ text: 'ウォークスルー' }, { text: 'ユースケース記述' }],
              ai: [{ text: 'ユースケース記述のたたき台や、例外ケースの洗い出しをAIに頼む。' }],
            },
            {
              name: '詳細設計', sub: '内部の構造を決める',
              practices: [{ text: 'インスペクション' }, { text: 'データ設計レビュー' }],
              ai: [{ text: 'データ設計やインターフェースの見直しの観点を、AIに指摘してもらう。' }],
            },
            {
              name: '実装', sub: '設計どおりコードにする',
              practices: [{ text: 'コーディング規約・静的解析' }, { text: 'コードレビュー', tags: ['team'] }],
              ai: [{ text: 'コードの補完・生成や、レビューの下読みにAIを使う。出力は人が読み、テストで確かめる。' }],
            },
          ],
        },
        {
          id: 'exploratory', label: '探索的に進める場合', example: '例: 新規事業',
          lane: [{ vp: 'team', label: 'チームビルディング' }],
          loop: { label: '↻ 短いサイクルで繰り返す' },
          steps: [
            {
              name: '小さく設計', sub: '今回作る分だけ決める',
              practices: [{ text: 'ストーリー分割' }, { text: 'ホワイトボードで設計の対話' }],
              ai: [{ text: 'ストーリー分割の案や、受け入れ条件の候補をAIに出してもらう。' }],
            },
            {
              name: '作る', sub: 'テストと一緒に書く',
              practices: [{ text: 'テスト駆動開発(TDD)' }, { text: 'ペア・モブプログラミング', tags: ['team'] }],
              ai: [{ text: 'テストの草案づくりや、ペアの相談相手としてAIを使う。通ったテストで確かめる。' }],
            },
            {
              name: '見せる', sub: '動くもので確かめる',
              practices: [{ text: 'デモ' }, { text: 'コードレビュー', tags: ['team'] }],
              ai: [{ text: 'デモの流れの案や、レビューコメントの下読みにAIを使う。' }],
            },
            {
              name: 'つなぐ', sub: 'いつも動く状態に保つ',
              practices: [{ text: '継続的インテグレーション' }, { text: '小さく頻繁にマージ' }],
              ai: [{ text: 'CIの失敗ログの要約や、原因の候補の洗い出しにAIを使う。' }],
            },
          ],
        },
      ],
      ai: { draft: true, note: 'AI活用の文言は下書きです(確認中)。' },
    },
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = details;
  else (self.SWE = self.SWE || {}).details = details;
})();
