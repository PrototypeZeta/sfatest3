import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/auth';

const prisma = new PrismaClient();

async function main() {
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    // Backfill newly introduced columns on seeded demo records without touching user data
    await prisma.account.updateMany({
      where: { code: 'ACC-1001', monthlyVisitTarget: null },
      data: { monthlyVisitTarget: 2 },
    });
    await prisma.account.updateMany({
      where: { code: 'ACC-1002', monthlyVisitTarget: null },
      data: { monthlyVisitTarget: 4 },
    });
    await prisma.account.updateMany({
      where: { code: 'ACC-1003', monthlyVisitTarget: null },
      data: { monthlyVisitTarget: 2 },
    });
    await prisma.account.updateMany({
      where: { code: 'ACC-1004', monthlyVisitTarget: null },
      data: { monthlyVisitTarget: 1 },
    });
    await prisma.opportunity.updateMany({
      where: { code: 'OPP-2026-001', monthlyVisitTarget: null },
      data: {
        dealType: 'MASS_PRODUCTION',
        monthlyVisitTarget: 4,
        massProdStartMonth: '2027-04',
        annualVolume: 120000,
      },
    });
    await prisma.opportunity.updateMany({
      where: { code: 'OPP-2026-002', monthlyVisitTarget: null },
      data: {
        dealType: 'SPOT',
        monthlyVisitTarget: 2,
      },
    });
    await prisma.opportunity.updateMany({
      where: { code: 'OPP-2026-003', monthlyVisitTarget: null },
      data: {
        dealType: 'RECURRING',
        monthlyVisitTarget: 1,
      },
    });
    await prisma.opportunity.updateMany({
      where: { code: 'OPP-2026-004', monthlyVisitTarget: null },
      data: {
        dealType: 'MASS_PRODUCTION',
        monthlyVisitTarget: 2,
        massProdStartMonth: '2027-09',
        annualVolume: 45000,
      },
    });
    // Backfill 3-axis classification (businessCategory & salesType) on seeded demo records
    await prisma.opportunity.updateMany({
      where: { code: 'OPP-2026-001', businessCategory: 'PRODUCT_SALES', salesType: 'NEW_BUSINESS' },
      data: { businessCategory: 'PRODUCT_SALES', salesType: 'EXISTING_EXPANSION' },
    });
    await prisma.opportunity.updateMany({
      where: { code: 'OPP-2026-002', businessCategory: 'PRODUCT_SALES', salesType: 'NEW_BUSINESS' },
      data: { businessCategory: 'SERVICE', salesType: 'EXISTING_EXPANSION' },
    });
    await prisma.opportunity.updateMany({
      where: { code: 'OPP-2026-003', businessCategory: 'PRODUCT_SALES', salesType: 'NEW_BUSINESS' },
      data: { businessCategory: 'MAINTENANCE', salesType: 'RENEWAL' },
    });
    await prisma.opportunity.updateMany({
      where: { code: 'OPP-2026-004', businessCategory: 'PRODUCT_SALES', salesType: 'NEW_BUSINESS' },
      data: { businessCategory: 'PRODUCT_SALES', salesType: 'EXISTING_EXPANSION' },
    });
    await prisma.opportunity.updateMany({
      where: { code: 'OPP-2026-005', businessCategory: 'PRODUCT_SALES', salesType: 'NEW_BUSINESS' },
      data: { businessCategory: 'CUSTOM_DEV', salesType: 'NEW_BUSINESS' },
    });
    // Backfill sample responsibilitySummary on seeded demo users (only if currently null)
    await Promise.all([
      prisma.user.updateMany({
        where: { code: 'EMP-001', responsibilitySummary: null },
        data: {
          responsibilitySummary:
            'グループ統括・大手製造業（アペックスHD等）DX基盤・物流自動化案件の責任者',
        },
      }),
      prisma.user.updateMany({
        where: { code: 'EMP-002', responsibilitySummary: null },
        data: {
          responsibilitySummary:
            '自動車・EV量産化案件（アペックス・モビリティ）およびクラウド保守契約の主担当',
        },
      }),
      prisma.user.updateMany({
        where: { code: 'EMP-003', responsibilitySummary: null },
        data: {
          responsibilitySummary:
            '再エネ・蓄電所向け高耐久ユニット（ホライゾン・エネルギー）および新規開拓担当',
        },
      }),
    ]);
    // Failsafe: never leave the system with zero active ADMIN users (recovers EMP-001 if locked out)
    const activeAdmins = await prisma.user.count({
      where: { role: 'ADMIN', active: true },
    });
    if (activeAdmins === 0) {
      await prisma.user.updateMany({
        where: { code: 'EMP-001' },
        data: { active: true, role: 'ADMIN' },
      });
    }
    await ensureExpandedDemoData();
    console.log(`Database already has ${existingUsers} users. Applied non-destructive backfill & demo expansion.`);
    return;
  }

  const defaultPass = hashPassword('password123');

  // Users (ADMIN / MANAGER / SALES)
  const tanaka = await prisma.user.create({
    data: {
      code: 'EMP-001',
      name: '田中 健太',
      email: 'k.tanaka@example-corp.jp',
      passwordHash: defaultPass,
      department: 'エンタープライズ営業第一部',
      responsibilitySummary:
        'グループ統括・大手製造業（アペックスHD等）DX基盤・物流自動化案件の責任者',
      role: 'ADMIN',
    },
  });

  const sato = await prisma.user.create({
    data: {
      code: 'EMP-002',
      name: '佐藤 美咲',
      email: 'm.sato@example-corp.jp',
      passwordHash: defaultPass,
      department: 'エンタープライズ営業第一部',
      responsibilitySummary:
        '自動車・EV量産化案件（アペックス・モビリティ）およびクラウド保守契約の主担当',
      role: 'MANAGER',
    },
  });

  const suzuki = await prisma.user.create({
    data: {
      code: 'EMP-003',
      name: '鈴木 大輔',
      email: 'd.suzuki@example-corp.jp',
      passwordHash: defaultPass,
      department: 'グローバル営業部',
      responsibilitySummary:
        '再エネ・蓄電所向け高耐久ユニット（ホライゾン・エネルギー）および新規開拓担当',
      role: 'SALES',
    },
  });

  // Accounts (with parent-child group hierarchy)
  const apexHoldings = await prisma.account.create({
    data: {
      code: 'ACC-1001',
      name: 'アペックス・ホールディングス株式会社',
      nameEn: 'Apex Holdings Inc.',
      industry: '精密機器・製造',
      website: 'https://apex-holdings.example.com',
      phone: '03-5555-0100',
      address: '東京都千代田区丸の内1-1-1',
      employeeCount: 4200,
      annualRevenue: 185000000000,
      rank: 'S',
      description: '国内大手製造業グループ本社。グループ全体のDX・調達刷新を推進中。',
      ownerId: tanaka.id,
    },
  });

  const apexAuto = await prisma.account.create({
    data: {
      code: 'ACC-1002',
      name: 'アペックス・モビリティ株式会社',
      nameEn: 'Apex Mobility Co., Ltd.',
      industry: '自動車・車載システム',
      website: 'https://mobility.apex.example.com',
      phone: '052-555-0120',
      address: '愛知県名古屋市中村区名駅2-2-2',
      employeeCount: 1500,
      annualRevenue: 62000000000,
      rank: 'S',
      parentAccountId: apexHoldings.id,
      description: '次世代EV制御ユニット開発部門が主要ターゲット。',
      ownerId: sato.id,
    },
  });

  const novaTech = await prisma.account.create({
    data: {
      code: 'ACC-1003',
      name: 'ノヴァテック・ソリューションズ株式会社',
      nameEn: 'NovaTech Solutions Ltd.',
      industry: 'IT・クラウドサービス',
      website: 'https://novatech.example.jp',
      phone: '03-5555-0240',
      address: '東京都港区六本木3-3-3',
      employeeCount: 380,
      annualRevenue: 8400000000,
      rank: 'A',
      description: '急成長中のSaaS・クラウドインフラ企業。データセンター向け製品・保守契約を検討。',
      ownerId: sato.id,
    },
  });

  const horizonEnergy = await prisma.account.create({
    data: {
      code: 'ACC-1004',
      name: 'ホライズン・エナジー株式会社',
      nameEn: 'Horizon Energy Corp.',
      industry: 'エネルギー・再生可能電力',
      website: 'https://horizon-energy.example.jp',
      phone: '06-5555-0310',
      address: '大阪府大阪市北区梅田4-4-4',
      employeeCount: 920,
      annualRevenue: 31000000000,
      rank: 'A',
      description: '蓄電システムおよび太陽光インバータの大手メーカー。',
      ownerId: suzuki.id,
    },
  });

  const kantoLogistics = await prisma.account.create({
    data: {
      code: 'ACC-1005',
      name: '関東ロジスティクス株式会社',
      nameEn: 'Kanto Logistics Inc.',
      industry: '物流・倉庫オートメーション',
      phone: '045-555-0480',
      address: '神奈川県横浜市西区みなとみらい5-5-5',
      employeeCount: 640,
      annualRevenue: 14500000000,
      rank: 'B',
      description: '自動倉庫ロボット導入に伴う基幹システム刷新案件。',
      ownerId: tanaka.id,
    },
  });

  // Contacts
  await prisma.contact.createMany({
    data: [
      {
        lastName: '高橋',
        firstName: '誠',
        department: '経営企画部',
        title: '部長',
        email: 'm.takahashi@apex-holdings.example.com',
        phone: '03-5555-0101',
        isKeyPerson: true,
        accountId: apexHoldings.id,
        notes: '予算決裁権者。ROIと導入実績を重視。',
      },
      {
        lastName: '中村',
        firstName: '由紀',
        department: '次世代開発本部',
        title: 'チーフエンジニア',
        email: 'y.nakamura@mobility.apex.example.com',
        phone: '052-555-0125',
        isKeyPerson: true,
        accountId: apexAuto.id,
        notes: '技術評価の最終責任者。信頼性データに強い関心。',
      },
      {
        lastName: '小林',
        firstName: '亮太',
        department: 'インフラ基盤部',
        title: 'マネージャー',
        email: 'r.kobayashi@novatech.example.jp',
        phone: '03-5555-0245',
        isKeyPerson: true,
        accountId: novaTech.id,
      },
      {
        lastName: '渡辺',
        firstName: '直樹',
        department: '調達部',
        title: '課長',
        email: 'n.watanabe@horizon-energy.example.jp',
        phone: '06-5555-0318',
        isKeyPerson: false,
        accountId: horizonEnergy.id,
      },
      {
        lastName: '伊藤',
        firstName: '沙織',
        department: 'DX推進室',
        title: '室長',
        email: 's.ito@kanto-logi.example.jp',
        phone: '045-555-0482',
        isKeyPerson: true,
        accountId: kantoLogistics.id,
      },
    ],
  });

  // Leads
  await prisma.lead.createMany({
    data: [
      {
        company: 'ミライロボティクス株式会社',
        lastName: '山本',
        firstName: '拓海',
        title: '開発部長',
        email: 't.yamamoto@mirai-robotics.example.jp',
        phone: '03-5555-0911',
        source: 'EXHIBITION',
        status: 'QUALIFIED',
        rating: 'HOT',
        estimatedAmount: 12000000,
        industry: 'ロボティクス・FA',
        notes: '展示会ブースにて詳細ヒアリング済。来月デモ希望。',
        ownerId: sato.id,
      },
      {
        company: 'サンライズ医療機器株式会社',
        lastName: '加藤',
        firstName: '恵子',
        title: '品質保証マネージャー',
        email: 'k.kato@sunrise-med.example.jp',
        phone: '044-555-0822',
        source: 'WEB',
        status: 'CONTACTED',
        rating: 'WARM',
        estimatedAmount: 6500000,
        industry: '医療機器',
        notes: 'Webフォームより資料請求。初回Web会議の日程調整中。',
        ownerId: tanaka.id,
      },
      {
        company: 'グローバル・マテリアルズ株式会社',
        lastName: '吉田',
        firstName: '健一',
        title: '営業企画課長',
        email: 'k.yoshida@global-mat.example.jp',
        phone: '06-5555-0733',
        source: 'REFERRAL',
        status: 'NEW',
        rating: 'WARM',
        estimatedAmount: 8000000,
        industry: '素材・化学',
        notes: 'パートナー企業からの紹介案件。今週中に初回連絡予定。',
        ownerId: suzuki.id,
      },
    ],
  });

  // Products
  const prodCore = await prisma.product.create({
    data: {
      code: 'PRD-100',
      name: 'Enterprise Core プラットフォーム',
      category: 'ソフトウェアライセンス',
      series: 'Core-X',
      unitPrice: 1200000,
      unit: '年額/式',
      specSummary: '標準業務基盤・SSO・監査ログ・API連携込み',
    },
  });

  const prodModule = await prisma.product.create({
    data: {
      code: 'PRD-200',
      name: '高信頼パワーユニットモジュール',
      category: 'ハードウェア・産業機器',
      series: 'HV-Pro',
      unitPrice: 45000,
      unit: '台',
      specSummary: '定格450V / 動作温度 -40〜125℃ / 長寿命設計',
    },
  });

  const prodSupport = await prisma.product.create({
    data: {
      code: 'PRD-300',
      name: '導入支援・カスタム連携パッケージ',
      category: 'プロフェッショナルサービス',
      series: 'PS-Std',
      unitPrice: 2500000,
      unit: '式',
      specSummary: '要件定義・データ移行・既存ERP連携・定着化トレーニング',
    },
  });

  // Opportunities
  const now = new Date();
  const daysFromNow = (d: number) => new Date(now.getTime() + d * 86400000);

  const opp1 = await prisma.opportunity.create({
    data: {
      code: 'OPP-2026-001',
      name: '次世代EV制御プラットフォーム向けパワーユニット採用案件',
      accountId: apexAuto.id,
      ownerId: sato.id,
      businessCategory: 'PRODUCT_SALES',
      dealType: 'MASS_PRODUCTION',
      salesType: 'EXISTING_EXPANSION',
      monthlyVisitTarget: 4,
      massProdStartMonth: '2027-04',
      annualVolume: 120000,
      stage: 'NEGOTIATION',
      probability: 80,
      amount: 18500000,
      closeDate: daysFromNow(18),
      rank: 'A',
      competitor: '競合A社（国内大手）',
      nextStep: '最終見積条件の合意と品質保証書の提出',
      nextActionDate: daysFromNow(3),
      description: '2027年量産モデル向けの基幹ユニット。技術評価は合格済で価格・納期条件の最終調整フェーズ。',
    },
  });

  const opp2 = await prisma.opportunity.create({
    data: {
      code: 'OPP-2026-002',
      name: 'グループ横断 営業・調達データ統合基盤の刷新',
      accountId: apexHoldings.id,
      ownerId: tanaka.id,
      businessCategory: 'SERVICE',
      dealType: 'SPOT',
      salesType: 'EXISTING_EXPANSION',
      monthlyVisitTarget: 2,
      stage: 'PROPOSAL',
      probability: 55,
      amount: 24000000,
      closeDate: daysFromNow(45),
      rank: 'A',
      competitor: '外資系CRMベンダーB社',
      nextStep: '経営企画部向けPoCデモンストレーション実施',
      nextActionDate: daysFromNow(5),
      description: '子会社5社を含むグループ全体の案件可視化と見積承認フローの統一。',
    },
  });

  const opp3 = await prisma.opportunity.create({
    data: {
      code: 'OPP-2026-003',
      name: 'クラウド基盤監視・保守パッケージ年間契約',
      accountId: novaTech.id,
      ownerId: sato.id,
      businessCategory: 'MAINTENANCE',
      dealType: 'RECURRING',
      salesType: 'RENEWAL',
      monthlyVisitTarget: 1,
      stage: 'CLOSED_WON',
      probability: 100,
      amount: 7200000,
      closeDate: daysFromNow(-5),
      rank: 'A',
      nextStep: 'キックオフMTGとアカウント発行',
      description: '3年長期契約の初年度分を受注。アップセル余地あり。',
    },
  });

  const opp4 = await prisma.opportunity.create({
    data: {
      code: 'OPP-2026-004',
      name: '系統用蓄電所向け高耐久ユニット第2期納入',
      accountId: horizonEnergy.id,
      ownerId: suzuki.id,
      businessCategory: 'PRODUCT_SALES',
      dealType: 'MASS_PRODUCTION',
      salesType: 'EXISTING_EXPANSION',
      monthlyVisitTarget: 2,
      massProdStartMonth: '2027-09',
      annualVolume: 45000,
      stage: 'DISCOVERY',
      probability: 30,
      amount: 15000000,
      closeDate: daysFromNow(75),
      rank: 'B',
      competitor: '海外メーカーC社',
      nextStep: '技術仕様書とサンプル評価スケジュールの確定',
      nextActionDate: daysFromNow(7),
      description: '九州エリアの新設蓄電所プロジェクト向け。要求スペックの精査中。',
    },
  });

  const opp5 = await prisma.opportunity.create({
    data: {
      code: 'OPP-2026-005',
      name: '自動倉庫ロボット制御システム連携案件',
      accountId: kantoLogistics.id,
      ownerId: tanaka.id,
      businessCategory: 'CUSTOM_DEV',
      dealType: 'SPOT',
      salesType: 'NEW_BUSINESS',
      stage: 'QUALIFICATION',
      probability: 15,
      amount: 9500000,
      closeDate: daysFromNow(90),
      rank: 'C',
      nextStep: 'DX推進室との要件ヒアリング',
      nextActionDate: daysFromNow(10),
      description: '初期情報収集フェーズ。既存WMSとの連携可否を確認中。',
    },
  });

  // Activities
  await prisma.activity.createMany({
    data: [
      {
        type: 'VISIT',
        subject: '最終価格条件および納期スケジュール協議',
        description:
          '中村チーフエンジニア・購買担当と面談。技術評価はすべてクリア。数量ボリュームディスカウント5%適用を条件に今月末の内示獲得見込み。',
        activityDate: daysFromNow(-1),
        nextActionDate: daysFromNow(3),
        attendees: '中村 由紀 氏（次世代開発本部）',
        companions: '田中 健太（営業部長）',
        status: 'COMPLETED',
        accountId: apexAuto.id,
        opportunityId: opp1.id,
        ownerId: sato.id,
      },
      {
        type: 'ONLINE',
        subject: 'グループ横断基盤 PoC要件すり合わせMTG',
        description:
          '高橋部長へ画面プロトタイプを共有。見積一括取込とステージ別集計レポートの評価が非常に高い。次回役員向けデモの日程を仮押さえ。',
        activityDate: daysFromNow(-2),
        nextActionDate: daysFromNow(5),
        attendees: '高橋 誠 氏（経営企画部）',
        status: 'COMPLETED',
        accountId: apexHoldings.id,
        opportunityId: opp2.id,
        ownerId: tanaka.id,
      },
      {
        type: 'EMAIL',
        subject: '注文書受領およびキックオフ案内送付',
        description: '正式注文書を受領。来週のオンボーディング日程を送付完了。',
        activityDate: daysFromNow(-5),
        attendees: '小林 亮太 氏（インフラ基盤部）',
        status: 'COMPLETED',
        accountId: novaTech.id,
        opportunityId: opp3.id,
        ownerId: sato.id,
      },
      {
        type: 'CALL',
        subject: '蓄電所プロジェクト仕様確認とサンプル手配相談',
        description: '調達部の渡辺課長へ電話ヒアリング。サンプル10台の評価依頼が来週発生する見込み。',
        activityDate: daysFromNow(-3),
        nextActionDate: daysFromNow(7),
        attendees: '渡辺 直樹 氏（調達部）',
        status: 'COMPLETED',
        accountId: horizonEnergy.id,
        opportunityId: opp4.id,
        ownerId: suzuki.id,
      },
      {
        type: 'TASK',
        subject: 'アペックス・モビリティ向け品質保証書ドラフト作成',
        description: '品質保証部門へ確認依頼を出し、金曜日までに顧客提示版を確定させる。',
        activityDate: daysFromNow(2),
        nextActionDate: daysFromNow(3),
        status: 'PLANNED',
        accountId: apexAuto.id,
        opportunityId: opp1.id,
        ownerId: sato.id,
      },
    ],
  });

  // Quotes
  await prisma.quote.create({
    data: {
      quoteNumber: 'QT-2026-001',
      title: '次世代EVパワーユニット 初期量産ロット見積書',
      status: 'PRESENTED',
      issueDate: daysFromNow(-4),
      validUntil: daysFromNow(26),
      totalAmount: 18500000,
      accountId: apexAuto.id,
      opportunityId: opp1.id,
      notes: 'ボリュームディスカウント適用後の最終提示価格。',
      items: {
        create: [
          {
            productId: prodModule.id,
            productName: prodModule.name,
            quantity: 350,
            unitPrice: 45000,
            targetPrice: 43000,
            subtotal: 15750000,
          },
          {
            productId: prodSupport.id,
            productName: prodSupport.name,
            quantity: 1,
            unitPrice: 2750000,
            targetPrice: 2500000,
            subtotal: 2750000,
          },
        ],
      },
    },
  });

  await prisma.quote.create({
    data: {
      quoteNumber: 'QT-2026-002',
      title: 'グループ横断基盤 初期導入・年間ライセンス概算見積',
      status: 'DRAFT',
      issueDate: daysFromNow(-1),
      validUntil: daysFromNow(30),
      totalAmount: 24000000,
      accountId: apexHoldings.id,
      opportunityId: opp2.id,
      notes: 'PoC完了後に正式版へ更新予定。',
      items: {
        create: [
          {
            productId: prodCore.id,
            productName: prodCore.name,
            quantity: 15,
            unitPrice: 1200000,
            subtotal: 18000000,
          },
          {
            productId: prodSupport.id,
            productName: prodSupport.name,
            quantity: 2,
            unitPrice: 3000000,
            subtotal: 6000000,
          },
        ],
      },
    },
  });

  await ensureExpandedDemoData();
  console.log('Seed completed successfully!');
}

async function ensureExpandedDemoData() {
  const now = new Date();
  const daysFromNow = (d: number) => new Date(now.getTime() + d * 86400000);

  const [tanaka, sato, suzuki, accHoldings, accAuto, accNova, accHorizon, accKanto] =
    await Promise.all([
      prisma.user.findUnique({ where: { code: 'EMP-001' } }),
      prisma.user.findUnique({ where: { code: 'EMP-002' } }),
      prisma.user.findUnique({ where: { code: 'EMP-003' } }),
      prisma.account.findUnique({ where: { code: 'ACC-1001' } }),
      prisma.account.findUnique({ where: { code: 'ACC-1002' } }),
      prisma.account.findUnique({ where: { code: 'ACC-1003' } }),
      prisma.account.findUnique({ where: { code: 'ACC-1004' } }),
      prisma.account.findUnique({ where: { code: 'ACC-1005' } }),
    ]);

  if (!accHoldings || !accAuto || !accHorizon || !accKanto) {
    return;
  }

  // 0. Upsert demo Distributor / REP / EMS accounts and backfill B2B fields non-destructively
  const accDistributor = await prisma.account.upsert({
    where: { code: 'ACC-2001' },
    create: {
      code: 'ACC-2001',
      erpCode: 'ERP-D001',
      name: '東京エレクトロニクス商事株式会社',
      nameEn: 'Tokyo Electronics Trading Co., Ltd.',
      nameKana: 'トウキョウエレクトロニクスショウジ',
      accountCategory: 'DISTRIBUTOR',
      salesChannel: 'DIRECT',
      accountStatus: 'ACTIVE',
      country: '日本',
      industry: '電子部品専門商社',
      phone: '03-5555-8800',
      address: '東京都中央区日本橋2-8-1',
      rank: 'A',
      monthlyVisitTarget: 2,
      description: '国内大手製造業・エネルギー系顧客向けの主要特約代理店。',
      ownerId: tanaka?.id ?? null,
    },
    update: {},
  });

  const accRep = await prisma.account.upsert({
    where: { code: 'ACC-2002' },
    create: {
      code: 'ACC-2002',
      erpCode: 'ERP-R001',
      name: 'パシフィック・テック・レップス合同会社',
      nameEn: 'Pacific Tech Reps LLC',
      nameKana: 'パシフィックテックレップス',
      accountCategory: 'REP',
      salesChannel: 'DIRECT',
      accountStatus: 'ACTIVE',
      country: '日本 / USA',
      industry: '営業代理・技術レップ',
      phone: '03-5555-8900',
      address: '東京都港区赤坂4-2-10',
      rank: 'B',
      monthlyVisitTarget: 1,
      description: '日米クロスボーダーの車載・蓄電所案件を担当する技術REPパートナー。',
      ownerId: suzuki?.id ?? null,
    },
    update: {},
  });

  const accEms = await prisma.account.upsert({
    where: { code: 'ACC-2003' },
    create: {
      code: 'ACC-2003',
      erpCode: 'ERP-E001',
      name: '東海精密EMS株式会社',
      nameEn: 'Tokai Precision EMS Inc.',
      nameKana: 'トウカイセイミツイーエムエス',
      accountCategory: 'EMS',
      salesChannel: 'DIRECT',
      accountStatus: 'ACTIVE',
      country: '日本',
      industry: '電子機器受託製造 (EMS)',
      phone: '052-555-7700',
      address: '愛知県岡崎市工業団地5-12',
      rank: 'A',
      monthlyVisitTarget: 2,
      description: 'アペックス・モビリティ向け車載制御基板の量産実装を担当するEMSパートナー。',
      ownerId: sato?.id ?? null,
    },
    update: {},
  });

  await Promise.all([
    prisma.account.updateMany({
      where: { code: 'ACC-1001', erpCode: null },
      data: {
        erpCode: 'ERP-10001',
        nameKana: 'アペックスホールディングス',
        accountCategory: 'SET_MAKER',
        salesChannel: 'DIRECT',
        accountStatus: 'ACTIVE',
        country: '日本',
      },
    }),
    prisma.account.updateMany({
      where: { code: 'ACC-1002', erpCode: null },
      data: {
        erpCode: 'ERP-10002',
        nameKana: 'アペックスモビリティ',
        accountCategory: 'SET_MAKER',
        salesChannel: 'HYBRID',
        accountStatus: 'ACTIVE',
        country: '日本',
        distributorAccountId: accDistributor.id,
        emsAccountId: accEms.id,
      },
    }),
    prisma.account.updateMany({
      where: { code: 'ACC-1003', erpCode: null },
      data: {
        erpCode: 'ERP-10003',
        nameKana: 'ノヴァテックソリューションズ',
        accountCategory: 'SET_MAKER',
        salesChannel: 'DIRECT',
        accountStatus: 'ACTIVE',
        country: '日本',
      },
    }),
    prisma.account.updateMany({
      where: { code: 'ACC-1004', erpCode: null },
      data: {
        erpCode: 'ERP-10004',
        nameKana: 'ホライズンエナジー',
        accountCategory: 'SET_MAKER',
        salesChannel: 'DISTRIBUTOR',
        accountStatus: 'ACTIVE',
        country: '日本',
        distributorAccountId: accDistributor.id,
        repAccountId: accRep.id,
      },
    }),
    prisma.account.updateMany({
      where: { code: 'ACC-1005', erpCode: null },
      data: {
        erpCode: 'ERP-10005',
        nameKana: 'カントウロジスティクス',
        accountCategory: 'SET_MAKER',
        salesChannel: 'REP',
        accountStatus: 'PROSPECT',
        country: '日本',
        repAccountId: accRep.id,
      },
    }),
  ]);

  // 0b. Ensure realistic Contacts across ALL 8 accounts (2-3 per account, idempotent by accountId + email)
  const extraContacts = [
    // ACC-1001 アペックス・ホールディングス
    {
      accountId: accHoldings.id,
      lastName: '森田',
      firstName: '浩二',
      department: '情報システム部',
      title: '課長',
      email: 'k.morita@apex-holdings.example.com',
      phone: '03-5555-0108',
      mobile: '090-1102-3301',
      isKeyPerson: true,
      notes: 'セキュリティ・SOC2・SSO連携・監査ログ要件の技術確認責任者。',
    },
    {
      accountId: accHoldings.id,
      lastName: '藤本',
      firstName: '彩香',
      department: 'グループ調達本部',
      title: '主任',
      email: 'a.fujimoto@apex-holdings.example.com',
      phone: '03-5555-0112',
      isKeyPerson: false,
      notes: 'グループ全社契約・発注条件および見積比較の窓口。',
    },
    // ACC-1002 アペックス・モビリティ
    {
      accountId: accAuto.id,
      lastName: '斉藤',
      firstName: '健一',
      department: '名古屋工場 品質保証課',
      title: '課長',
      email: 'k.saito@mobility.apex.example.com',
      phone: '052-555-0128',
      mobile: '080-2204-5510',
      isKeyPerson: true,
      notes: 'IATF16949準拠の工程監査・量産立上げ品質承認の責任者。',
    },
    {
      accountId: accAuto.id,
      lastName: '岡田',
      firstName: '翔太',
      department: '購買部 電子部品調達グループ',
      title: '担当',
      email: 's.okada@mobility.apex.example.com',
      phone: '052-555-0131',
      isKeyPerson: false,
      notes: '量産単価・納期・東京エレクトロニクス商事経由の商流調整窓口。',
    },
    // ACC-1003 ノヴァテック・ソリューションズ
    ...(accNova
      ? [
          {
            accountId: accNova.id,
            lastName: '原田',
            firstName: '剛',
            department: 'CTO室',
            title: '執行役員',
            email: 't.harada@novatech.example.jp',
            phone: '03-5555-0241',
            isKeyPerson: true,
            notes: 'データセンター投資・年間保守契約の最終決裁者。',
          },
          {
            accountId: accNova.id,
            lastName: '井上',
            firstName: '舞',
            department: 'プラットフォーム運用部',
            title: 'リーダー',
            email: 'm.inoue@novatech.example.jp',
            phone: '03-5555-0248',
            isKeyPerson: false,
            notes: '大阪リージョン増設および監視パッケージの日次運用窓口。',
          },
        ]
      : []),
    // ACC-1004 ホライズン・エナジー
    {
      accountId: accHorizon.id,
      lastName: '松本',
      firstName: '隆志',
      department: '系統蓄電システム開発部',
      title: '部長',
      email: 't.matsumoto@horizon-energy.example.jp',
      phone: '06-5555-0312',
      mobile: '090-3318-7721',
      isKeyPerson: true,
      notes: '第2期大型蓄電所の標準採用スペック決定権者。',
    },
    {
      accountId: accHorizon.id,
      lastName: '西村',
      firstName: '優子',
      department: '保守運用部',
      title: 'マネージャー',
      email: 'y.nishimura@horizon-energy.example.jp',
      phone: '06-5555-0325',
      isKeyPerson: false,
      notes: '蓄電所リモート監視SLA・年次点検プランの運用責任者。',
    },
    // ACC-1005 関東ロジスティクス
    {
      accountId: accKanto.id,
      lastName: '吉田',
      firstName: '達也',
      department: '横浜自動倉庫',
      title: '現場主任',
      email: 't.yoshida@kanto-logi.example.jp',
      phone: '045-555-0488',
      mobile: '090-4410-8822',
      isKeyPerson: false,
      notes: '横浜倉庫の現地実機テスト・耐ノイズ評価の現場窓口。',
    },
    {
      accountId: accKanto.id,
      lastName: '青木',
      firstName: '康平',
      department: '情報システム課',
      title: '係長',
      email: 'k.aoki@kanto-logi.example.jp',
      phone: '045-555-0485',
      isKeyPerson: false,
      notes: '既存WMSのREST API連携・リアルタイム在庫同期仕様の担当。',
    },
    // ACC-2001 東京エレクトロニクス商事（代理店・商社）
    {
      accountId: accDistributor.id,
      lastName: '石井',
      firstName: '慎太郎',
      department: '第一営業部 車載・産機課',
      title: '課長',
      email: 's.ishii@tokyo-elec-trading.example.jp',
      phone: '03-5555-8811',
      mobile: '090-5512-9011',
      isKeyPerson: true,
      notes: 'アペックス・モビリティ／ホライズン・エナジー向け商流の統括営業担当。',
    },
    {
      accountId: accDistributor.id,
      lastName: '木村',
      firstName: '恵美',
      department: '業務部 受発注センター',
      title: '主任',
      email: 'e.kimura@tokyo-elec-trading.example.jp',
      phone: '03-5555-8820',
      isKeyPerson: false,
      notes: 'EDI発注・納期調整・在庫引当の実務窓口。',
    },
    // ACC-2002 パシフィック・テック・レップス（REP）
    {
      accountId: accRep.id,
      lastName: '中川',
      firstName: '俊介',
      department: '経営・営業統括',
      title: '代表取締役',
      email: 's.nakagawa@pacific-tech-reps.example.com',
      phone: '03-5555-9901',
      mobile: '090-6620-4100',
      isKeyPerson: true,
      notes: '関東ロジスティクス・ホライズン・エナジー開拓を主導するREP代表。',
    },
    {
      accountId: accRep.id,
      lastName: '清水',
      firstName: '健太',
      department: '技術営業グループ',
      title: 'FAE',
      email: 'k.shimizu@pacific-tech-reps.example.com',
      phone: '03-5555-9905',
      isKeyPerson: false,
      notes: '顧客先での技術ヒアリング・初回デモ同行担当。',
    },
    // ACC-2003 東海精密EMS（EMS・受託製造）
    {
      accountId: accEms.id,
      lastName: '長谷川',
      firstName: '誠一',
      department: '生産技術部',
      title: '部長',
      email: 's.hasegawa@tokai-ems.example.jp',
      phone: '052-555-7711',
      mobile: '080-7715-2044',
      isKeyPerson: true,
      notes: 'アペックス・モビリティ向け車載基板SMT実装ラインの量産責任者。',
    },
    {
      accountId: accEms.id,
      lastName: '坂本',
      firstName: '真由美',
      department: '資材調達課',
      title: '主任',
      email: 'm.sakamoto@tokai-ems.example.jp',
      phone: '052-555-7718',
      isKeyPerson: false,
      notes: '量産部材のフォーキャスト共有・部品手配窓口。',
    },
  ];

  for (const c of extraContacts) {
    const exists = await prisma.contact.findFirst({
      where: { accountId: c.accountId, email: c.email },
      select: { id: true },
    });
    if (!exists) {
      await prisma.contact.create({ data: c });
    }
  }

  // 1. Upsert 4 Account-level Big Projects
  const prjEv = await prisma.project.upsert({
    where: { code: 'PRJ-2026-001' },
    create: {
      code: 'PRJ-2026-001',
      name: '次世代EVプラットフォーム 2027量産計画',
      status: 'ACTIVE',
      targetPeriod: '2026Q4〜2027Q4',
      description:
        'アペックス・モビリティ向け次世代EV制御ユニットの量産採用から評価ベンチ受託開発・量産立上げ技術支援までを束ねる基幹プロジェクト。',
      accountId: accAuto.id,
      ownerId: sato?.id ?? null,
    },
    update: {},
  });

  const prjGroupDx = await prisma.project.upsert({
    where: { code: 'PRJ-2026-002' },
    create: {
      code: 'PRJ-2026-002',
      name: 'グループ全社 DX・営業調達データ統合計画',
      status: 'ACTIVE',
      targetPeriod: '2026Q3〜2027Q2',
      description:
        'ホールディングス傘下5社の営業・調達・見積ワークフローを標準化し、SaaS分析基盤とERP連携保守まで一括展開する全社計画。',
      accountId: accHoldings.id,
      ownerId: tanaka?.id ?? null,
    },
    update: {},
  });

  const prjBattery = await prisma.project.upsert({
    where: { code: 'PRJ-2026-003' },
    create: {
      code: 'PRJ-2026-003',
      name: '九州・東北エリア大型蓄電所 増設プロジェクト',
      status: 'ACTIVE',
      targetPeriod: '2027Q1〜2028Q1',
      description:
        '再生可能エネルギー系統用蓄電所の第1期追加納入〜第2期量産採用・遠隔予防保守までを包括するエネルギー事業大型案件群。',
      accountId: accHorizon.id,
      ownerId: suzuki?.id ?? null,
    },
    update: {},
  });

  const prjWarehouse = await prisma.project.upsert({
    where: { code: 'PRJ-2026-004' },
    create: {
      code: 'PRJ-2026-004',
      name: '横浜次世代自動倉庫 オートメーション化計画',
      status: 'PLANNING',
      targetPeriod: '2027Q2〜2027Q4',
      description:
        '自動倉庫ロボット制御連携ソフトウェアの受託開発と、現場エッジゲートウェイ機器の一括導入を並行推進。',
      accountId: accKanto.id,
      ownerId: tanaka?.id ?? null,
    },
    update: {},
  });

  // 1b. Upsert 2-level nested child folders under アペックス・モビリティ (PRJ-2026-001)
  const prjEvMass = await prisma.project.upsert({
    where: { code: 'PRJ-2026-005' },
    create: {
      code: 'PRJ-2026-005',
      name: '量産・立上げフェーズ',
      status: 'ACTIVE',
      targetPeriod: '2026Q4〜2027Q4',
      description: 'パワーユニット量産採用および名古屋工場量産ライン立上げ支援をまとめるサブフォルダ。',
      accountId: accAuto.id,
      parentProjectId: prjEv.id,
      ownerId: sato?.id ?? null,
    },
    update: {},
  });

  const prjEvProto = await prisma.project.upsert({
    where: { code: 'PRJ-2026-006' },
    create: {
      code: 'PRJ-2026-006',
      name: '試作・評価開発フェーズ',
      status: 'ACTIVE',
      targetPeriod: '2026Q4〜2027Q1',
      description: '評価ベンチ・カスタムファームウェア開発など量産前の検証関連商談をまとめるサブフォルダ。',
      accountId: accAuto.id,
      parentProjectId: prjEv.id,
      ownerId: sato?.id ?? null,
    },
    update: {},
  });

  // 2. Link existing demo opportunities to their folders (non-destructive)
  await Promise.all([
    prisma.opportunity.updateMany({
      where: { code: 'OPP-2026-001', OR: [{ projectId: null }, { projectId: prjEv.id }] },
      data: { projectId: prjEvMass.id },
    }),
    prisma.opportunity.updateMany({
      where: { code: 'OPP-2026-006', OR: [{ projectId: null }, { projectId: prjEv.id }] },
      data: { projectId: prjEvProto.id },
    }),
    prisma.opportunity.updateMany({
      where: { code: 'OPP-2026-007', OR: [{ projectId: null }, { projectId: prjEv.id }] },
      data: { projectId: prjEvMass.id },
    }),
    prisma.opportunity.updateMany({
      where: { code: 'OPP-2026-002', projectId: null },
      data: { projectId: prjGroupDx.id },
    }),
    prisma.opportunity.updateMany({
      where: { code: 'OPP-2026-004', projectId: null },
      data: { projectId: prjBattery.id },
    }),
    prisma.opportunity.updateMany({
      where: { code: 'OPP-2026-005', projectId: null },
      data: { projectId: prjWarehouse.id },
    }),
  ]);

  // 3. Upsert 7 additional realistic Opportunities across all 3 axes & stages
  const extraOpps = [
    {
      code: 'OPP-2026-006',
      name: 'EV制御ユニット評価ベンチ・カスタムファーム開発',
      accountId: accAuto.id,
      projectId: prjEvProto.id,
      ownerId: sato?.id ?? null,
      businessCategory: 'CUSTOM_DEV',
      dealType: 'SPOT',
      salesType: 'EXISTING_EXPANSION',
      stage: 'PROPOSAL',
      probability: 55,
      amount: 6800000,
      closeDate: daysFromNow(32),
      rank: 'A',
      monthlyVisitTarget: 2,
      competitor: '独立系受託開発ベンダーD社',
      nextStep: '仕様書レビューとテストベンチ工数見積の提出',
      nextActionDate: daysFromNow(4),
      description: '量産ユニットの信頼性検証を自動化するカスタムファームウェアおよび検査治具ソフトの受託開発。',
    },
    {
      code: 'OPP-2026-007',
      name: '量産ライン立上げ技術支援・品質監査サポート',
      accountId: accAuto.id,
      projectId: prjEvMass.id,
      ownerId: sato?.id ?? null,
      businessCategory: 'SERVICE',
      dealType: 'SPOT',
      salesType: 'EXISTING_EXPANSION',
      stage: 'DISCOVERY',
      probability: 30,
      amount: 4200000,
      closeDate: daysFromNow(65),
      rank: 'B',
      monthlyVisitTarget: 1,
      nextStep: '品質保証部門との現地立会いスケジュール調整',
      nextActionDate: daysFromNow(9),
      description: '名古屋工場の2027年量産ライン稼働に向けた技術指導・品質監査対応パッケージ。',
    },
    {
      code: 'OPP-2026-008',
      name: 'グループ5社向け分析ダッシュボード SaaS年間ライセンス',
      accountId: accHoldings.id,
      projectId: prjGroupDx.id,
      ownerId: tanaka?.id ?? null,
      businessCategory: 'SUBSCRIPTION',
      dealType: 'RECURRING',
      salesType: 'EXISTING_EXPANSION',
      stage: 'NEGOTIATION',
      probability: 80,
      amount: 9600000,
      closeDate: daysFromNow(22),
      rank: 'A',
      monthlyVisitTarget: 2,
      competitor: '海外BIツールE社',
      nextStep: '情報システム部セキュリティチェックシート最終承認',
      nextActionDate: daysFromNow(2),
      description: 'グループ役員・営業部長120ID向けのクラウド分析ライセンス（年額契約）。',
    },
    {
      code: 'OPP-2026-009',
      name: '既存基幹ERP連携アダプタ保守・運用サポート',
      accountId: accHoldings.id,
      projectId: prjGroupDx.id,
      ownerId: tanaka?.id ?? null,
      businessCategory: 'MAINTENANCE',
      dealType: 'RECURRING',
      salesType: 'RENEWAL',
      stage: 'CLOSED_WON',
      probability: 100,
      amount: 5400000,
      closeDate: daysFromNow(-12),
      rank: 'A',
      monthlyVisitTarget: 1,
      nextStep: '次期アップデート計画の四半期レビュー設定',
      description: '既存ERPと営業データ基盤をつなぐ連携ミドルウェアの年間24時間保守契約更新。',
    },
    {
      code: 'OPP-2026-010',
      name: '既設蓄電所リモート遠隔監視・予防保守契約',
      accountId: accHorizon.id,
      projectId: prjBattery.id,
      ownerId: suzuki?.id ?? null,
      businessCategory: 'MAINTENANCE',
      dealType: 'RECURRING',
      salesType: 'EXISTING_EXPANSION',
      stage: 'NEGOTIATION',
      probability: 80,
      amount: 6200000,
      closeDate: daysFromNow(15),
      rank: 'A',
      monthlyVisitTarget: 2,
      competitor: '現地保守代理店F社',
      nextStep: 'SLA（復旧時間保証）条項の法務確認完了',
      nextActionDate: daysFromNow(3),
      description: '既設3拠点の蓄電所に対する常時テレメトリ監視と年2回の定期点検パック。',
    },
    {
      code: 'OPP-2026-011',
      name: '第1期蓄電所向け冷却モジュール追加納入',
      accountId: accHorizon.id,
      projectId: prjBattery.id,
      ownerId: suzuki?.id ?? null,
      businessCategory: 'PRODUCT_SALES',
      dealType: 'SPOT',
      salesType: 'EXISTING_EXPANSION',
      stage: 'CLOSED_WON',
      probability: 100,
      amount: 11800000,
      closeDate: daysFromNow(-8),
      rank: 'A',
      monthlyVisitTarget: 1,
      nextStep: '来月納品分40台の出荷検査成績書送付',
      description: '夏季ピーク負荷対策としての高効率冷却モジュール追加採用。第2期量産への重要実績。',
    },
    {
      code: 'OPP-2026-012',
      name: '自動倉庫向けエッジゲートウェイ機器一括導入',
      accountId: accKanto.id,
      projectId: prjWarehouse.id,
      ownerId: tanaka?.id ?? null,
      businessCategory: 'PRODUCT_SALES',
      dealType: 'MASS_PRODUCTION',
      salesType: 'NEW_BUSINESS',
      stage: 'PROPOSAL',
      probability: 55,
      amount: 13200000,
      closeDate: daysFromNow(52),
      rank: 'B',
      monthlyVisitTarget: 3,
      massProdStartMonth: '2027-06',
      annualVolume: 8500,
      competitor: '台湾系IPCメーカーG社',
      nextStep: '横浜倉庫での耐ノイズ実機テスト実施',
      nextActionDate: daysFromNow(6),
      description: '全国6拠点の自動倉庫へ横展開予定の産業用エッジゲートウェイ機器。',
    },
  ];

  const oppMap: Record<string, string> = {};
  for (const data of extraOpps) {
    const opp = await prisma.opportunity.upsert({
      where: { code: data.code },
      create: data,
      update: {},
    });
    oppMap[data.code] = opp.id;
  }

  // Also fetch original opps for activity linking
  const existingOpps = await prisma.opportunity.findMany({
    where: { code: { in: ['OPP-2026-001', 'OPP-2026-002', 'OPP-2026-003', 'OPP-2026-004', 'OPP-2026-005'] } },
    select: { id: true, code: true },
  });
  for (const o of existingOpps) {
    oppMap[o.code] = o.id;
  }

  // 4. Add 10 realistic Activities (idempotent by subject)
  const extraActivities = [
    {
      type: 'VISIT',
      subject: 'EV評価ベンチ仕様レビューおよび開発スケジュール合意',
      description:
        '中村チーフエンジニアと技術仕様を詳細確認。CAN-FD通信ログ自動解析機能の追加要望を受領。来週中に修正見積を提示予定。',
      activityDate: daysFromNow(-1),
      nextActionDate: daysFromNow(4),
      attendees: '中村 由紀 氏（次世代開発本部）',
      companions: '技術開発部 山口',
      accountId: accAuto.id,
      opportunityId: oppMap['OPP-2026-006'] ?? null,
      ownerId: sato?.id ?? null,
    },
    {
      type: 'ONLINE',
      subject: '量産ライン品質監査チェックリスト事前すり合わせ',
      description:
        '名古屋工場の品質保証担当とWeb会議。量産開始6ヶ月前までに工程監査（IATF準拠）の事前リハーサルを実施する方針で合意。',
      activityDate: daysFromNow(-4),
      nextActionDate: daysFromNow(9),
      attendees: '名古屋工場 品質保証課 斉藤 氏',
      accountId: accAuto.id,
      opportunityId: oppMap['OPP-2026-007'] ?? null,
      ownerId: sato?.id ?? null,
    },
    {
      type: 'VISIT',
      subject: 'グループ5社SaaS導入 情報システム部セキュリティ説明会',
      description:
        '高橋部長・情シス責任者へSOC2対応・監査ログ・SSO連携構成を説明。懸念点はすべて解消し、来週の稟議回付が確定。',
      activityDate: daysFromNow(-2),
      nextActionDate: daysFromNow(2),
      attendees: '高橋 誠 氏（経営企画部長）、情報システム部 課長',
      companions: 'SE担当 松本',
      accountId: accHoldings.id,
      opportunityId: oppMap['OPP-2026-008'] ?? null,
      ownerId: tanaka?.id ?? null,
    },
    {
      type: 'EMAIL',
      subject: 'ERP連携保守更新 契約書締結および請求スケジュール送付',
      description:
        '年間保守契約の更新手続きが完了。四半期ごとのパフォーマンス点検レポート提出日程を共有済み。',
      activityDate: daysFromNow(-10),
      attendees: '高橋 誠 氏（経営企画部）',
      accountId: accHoldings.id,
      opportunityId: oppMap['OPP-2026-009'] ?? null,
      ownerId: tanaka?.id ?? null,
    },
    {
      type: 'VISIT',
      subject: '蓄電所リモート監視SLA条項および年次点検プラン協議',
      description:
        '渡辺課長・保守責任者と面談。異常検知時の4時間以内一次応答SLAを高く評価いただき、競合F社より優位に進行。',
      activityDate: daysFromNow(-3),
      nextActionDate: daysFromNow(3),
      attendees: '渡辺 直樹 氏（調達部課長）、保守運用チーム2名',
      accountId: accHorizon.id,
      opportunityId: oppMap['OPP-2026-010'] ?? null,
      ownerId: suzuki?.id ?? null,
    },
    {
      type: 'CALL',
      subject: '第1期冷却モジュール40台の納期確定・検査書類確認',
      description:
        '出荷予定日の最終確認を完了。現場から「第2期蓄電所でも同シリーズを標準採用したい」との前向きなコメントを獲得。',
      activityDate: daysFromNow(-6),
      attendees: '渡辺 直樹 氏（調達部）',
      accountId: accHorizon.id,
      opportunityId: oppMap['OPP-2026-011'] ?? null,
      ownerId: suzuki?.id ?? null,
    },
    {
      type: 'VISIT',
      subject: '横浜自動倉庫 現地環境調査・エッジ機器設置ポイント確認',
      description:
        '伊藤室長と倉庫現場を視察。フォークリフト周辺の無線干渉対策として金属筐体・有線冗長モデルを提案し高評価。来週実機テストを実施。',
      activityDate: daysFromNow(-2),
      nextActionDate: daysFromNow(6),
      attendees: '伊藤 沙織 氏（DX推進室長）、倉庫現場主任',
      companions: 'フィールドエンジニア 木村',
      accountId: accKanto.id,
      opportunityId: oppMap['OPP-2026-012'] ?? null,
      ownerId: tanaka?.id ?? null,
    },
    {
      type: 'ONLINE',
      subject: 'WMS連携API仕様ヒアリング（自動倉庫制御案件）',
      description:
        '既存WMSのREST API仕様書を受領。リアルタイム在庫同期のボトルネック箇所を特定し、次回提案書に反映する。',
      activityDate: daysFromNow(-5),
      nextActionDate: daysFromNow(8),
      attendees: '伊藤 沙織 氏（DX推進室長）',
      accountId: accKanto.id,
      opportunityId: oppMap['OPP-2026-005'] ?? null,
      ownerId: tanaka?.id ?? null,
    },
    {
      type: 'ONLINE',
      subject: '定例サクセスMTG・追加データセンター監視のアップセル打診',
      description:
        '小林マネージャーより現行監視パッケージの安定稼働に満足との評価。大阪リージョン新設に伴う追加契約の検討を開始。',
      activityDate: daysFromNow(-3),
      nextActionDate: daysFromNow(14),
      attendees: '小林 亮太 氏（インフラ基盤部マネージャー）',
      accountId: accNova?.id ?? accHoldings.id,
      opportunityId: oppMap['OPP-2026-003'] ?? null,
      ownerId: sato?.id ?? null,
    },
    {
      type: 'TASK',
      subject: '競合A社とのTCO（5年総保有コスト）比較シート作成',
      description:
        'パワーユニット量産案件の最終価格交渉に向け、初期単価差を故障率低下と保守工数削減で逆転する試算シートを準備。',
      activityDate: daysFromNow(0),
      nextActionDate: daysFromNow(2),
      accountId: accAuto.id,
      opportunityId: oppMap['OPP-2026-001'] ?? null,
      ownerId: sato?.id ?? null,
    },
  ];

  for (const act of extraActivities) {
    const exists = await prisma.activity.findFirst({
      where: { subject: act.subject, accountId: act.accountId },
      select: { id: true },
    });
    if (!exists) {
      await prisma.activity.create({
        data: {
          ...act,
          status: 'COMPLETED',
        },
      });
    }
  }

  // 5. Default Currency Rates (JPY base + USD / EUR, idempotent without overwriting admin edits)
  const defaultRates = [
    { code: 'JPY', name: '日本円 (JPY)', symbol: '¥', rateToJpy: 1, isBase: true },
    { code: 'USD', name: '米ドル (USD)', symbol: '$', rateToJpy: 150, isBase: false },
    { code: 'EUR', name: 'ユーロ (EUR)', symbol: '€', rateToJpy: 165, isBase: false },
  ];
  for (const r of defaultRates) {
    await prisma.currencyRate.upsert({
      where: { code: r.code },
      create: { ...r, updatedBy: 'システム初期設定' },
      update: {},
    });
  }

  // 6. Overseas Multi-Currency Demo Accounts (US / USD & Germany / EUR)
  const accUs = await prisma.account.upsert({
    where: { code: 'ACC-3001' },
    create: {
      code: 'ACC-3001',
      erpCode: 'ERP-30001',
      name: 'Vertex Automotive Systems Inc.',
      nameEn: 'Vertex Automotive Systems Inc.',
      nameKana: 'バーテックスオートモーティブシステムズ',
      shortName: 'Vertex Auto (US)',
      accountCategory: 'SET_MAKER',
      salesChannel: 'REP',
      accountStatus: 'ACTIVE',
      country: 'アメリカ',
      currency: 'USD',
      industry: '自動車・車載パワーエレクトロニクス',
      website: 'https://vertex-auto.example.com',
      phone: '+1-248-555-0190',
      address: '2400 Innovation Dr, Auburn Hills, MI, USA',
      employeeCount: 2800,
      annualRevenue: 950000000,
      rank: 'A',
      monthlyVisitTarget: 1,
      repAccountId: accRep.id,
      description: '北米大手EV Tier-1サプライヤー。車載インバータ向け高耐久モジュールのUSD建て量産商談を推進中。',
      ownerId: suzuki?.id ?? null,
    },
    update: {},
  });

  const accEu = await prisma.account.upsert({
    where: { code: 'ACC-3002' },
    create: {
      code: 'ACC-3002',
      erpCode: 'ERP-30002',
      name: 'RheinGrid Energy GmbH',
      nameEn: 'RheinGrid Energy GmbH',
      nameKana: 'ライングリッドエナジー',
      shortName: 'RheinGrid (DE)',
      accountCategory: 'SET_MAKER',
      salesChannel: 'DIRECT',
      accountStatus: 'ACTIVE',
      country: 'ドイツ',
      currency: 'EUR',
      industry: 'エネルギー・系統蓄電システム',
      website: 'https://rheingrid.example.de',
      phone: '+49-89-5550-2100',
      address: 'Carl-Zeiss-Ring 18, 85737 Ismaning, Munich, Germany',
      employeeCount: 1150,
      annualRevenue: 420000000,
      rank: 'A',
      monthlyVisitTarget: 1,
      description: '欧州向けグリッド蓄電システム大手。ドイツ本社との直接取引（EUR建て）で複数年供給を協議中。',
      ownerId: suzuki?.id ?? null,
    },
    update: {},
  });

  // Overseas Contacts
  const overseasContacts = [
    {
      accountId: accUs.id,
      lastName: 'Chen',
      firstName: 'Michael',
      department: 'Powertrain Engineering',
      title: 'VP of Engineering',
      email: 'm.chen@vertex-auto.example.com',
      phone: '+1-248-555-0192',
      isKeyPerson: true,
      notes: '北米次世代EVプラットフォームの技術承認・採用最終決裁者。',
    },
    {
      accountId: accUs.id,
      lastName: 'Miller',
      firstName: 'Sarah',
      department: 'Global Sourcing',
      title: 'Purchasing Manager',
      email: 's.miller@vertex-auto.example.com',
      phone: '+1-248-555-0195',
      isKeyPerson: false,
      notes: 'USD建て単価交渉・年間供給契約（LTA）の購買責任者。',
    },
    {
      accountId: accEu.id,
      lastName: 'Weber',
      firstName: 'Lukas',
      department: 'Grid Storage Systems',
      title: 'Head of Power Systems',
      email: 'l.weber@rheingrid.example.de',
      phone: '+49-89-5550-2110',
      isKeyPerson: true,
      notes: '欧州系統蓄電プロジェクトの技術責任者。CE規格および10年信頼性データを重視。',
    },
    {
      accountId: accEu.id,
      lastName: 'Becker',
      firstName: 'Hannah',
      department: 'Strategic Procurement',
      title: 'Procurement Lead',
      email: 'h.becker@rheingrid.example.de',
      phone: '+49-89-5550-2118',
      isKeyPerson: false,
      notes: 'EUR建て見積・インコタームズ（DDPミュンヘン）条件の調整窓口。',
    },
  ];
  for (const c of overseasContacts) {
    const exists = await prisma.contact.findFirst({
      where: { accountId: c.accountId, email: c.email },
      select: { id: true },
    });
    if (!exists) {
      await prisma.contact.create({ data: c });
    }
  }

  // Overseas Opportunities (USD & EUR)
  const overseasOpps = [
    {
      code: 'OPP-2026-013',
      name: '北米EVインバータ向け高耐久モジュール量産供給 (USD)',
      accountId: accUs.id,
      ownerId: suzuki?.id ?? null,
      businessCategory: 'PRODUCT_SALES',
      dealType: 'MASS_PRODUCTION',
      salesType: 'NEW_BUSINESS',
      stage: 'PROPOSAL',
      probability: 60,
      amount: 480000,
      currency: 'USD',
      closeDate: daysFromNow(55),
      rank: 'A',
      monthlyVisitTarget: 2,
      massProdStartMonth: '2027-07',
      annualVolume: 36000,
      competitor: '米国系パワー半導体メーカーV社',
      nextStep: 'ミシガン本社向け熱衝撃テストレポート送付・Web技術レビュー',
      nextActionDate: daysFromNow(5),
      description: 'パシフィック・テック・レップス経由で発掘した北米EV量産案件（USD建て）。',
    },
    {
      code: 'OPP-2026-014',
      name: '北米向け評価サンプル・カスタム評価ボード開発 (USD)',
      accountId: accUs.id,
      ownerId: suzuki?.id ?? null,
      businessCategory: 'CUSTOM_DEV',
      dealType: 'SPOT',
      salesType: 'NEW_BUSINESS',
      stage: 'NEGOTIATION',
      probability: 80,
      amount: 85000,
      currency: 'USD',
      closeDate: daysFromNow(18),
      rank: 'A',
      monthlyVisitTarget: 1,
      competitor: 'なし（技術先行）',
      nextStep: 'USD建て見積のPO受領・評価機出荷手配',
      nextActionDate: daysFromNow(3),
      description: '量産前フェーズの評価ボードおよび検証用ファームウェア一式のUSD建て案件。',
    },
    {
      code: 'OPP-2026-015',
      name: '欧州系統蓄電所向け高電圧パワーユニット導入 (EUR)',
      accountId: accEu.id,
      ownerId: suzuki?.id ?? null,
      businessCategory: 'PRODUCT_SALES',
      dealType: 'MASS_PRODUCTION',
      salesType: 'NEW_BUSINESS',
      stage: 'NEGOTIATION',
      probability: 75,
      amount: 320000,
      currency: 'EUR',
      closeDate: daysFromNow(35),
      rank: 'A',
      monthlyVisitTarget: 1,
      massProdStartMonth: '2027-05',
      annualVolume: 1800,
      competitor: '欧州系重電メーカーE社',
      nextStep: 'CE適合宣言書・DDP条件最終確認および契約書レビュー',
      nextActionDate: daysFromNow(4),
      description: 'ドイツ・ミュンヘン本社との直接取引（EUR建て）。バイエルン州向け蓄電所第1期プロジェクト。',
    },
    {
      code: 'OPP-2026-016',
      name: 'RheinGrid 既設蓄電設備 年間リモート保守契約 (EUR)',
      accountId: accEu.id,
      ownerId: suzuki?.id ?? null,
      businessCategory: 'MAINTENANCE',
      dealType: 'RECURRING',
      salesType: 'RENEWAL',
      stage: 'CLOSED_WON',
      probability: 100,
      amount: 65000,
      currency: 'EUR',
      closeDate: daysFromNow(-12),
      rank: 'B',
      description: 'EUR建て年間テクニカルサポートおよび遠隔診断SLA契約（受注済）。',
    },
  ];

  const overseasOppMap: Record<string, string> = {};
  for (const data of overseasOpps) {
    const opp = await prisma.opportunity.upsert({
      where: { code: data.code },
      create: data,
      update: {},
    });
    overseasOppMap[data.code] = opp.id;
  }

  // Overseas Quotes (USD & EUR, idempotent by quoteNumber)
  const existingUsQuote = await prisma.quote.findUnique({ where: { quoteNumber: 'QT-2026-013' } });
  if (!existingUsQuote) {
    await prisma.quote.create({
      data: {
        quoteNumber: 'QT-2026-013',
        title: 'Vertex Auto EV評価ボード・カスタム開発見積 (USD)',
        status: 'PRESENTED',
        issueDate: daysFromNow(-5),
        validUntil: daysFromNow(25),
        totalAmount: 85000,
        currency: 'USD',
        notes: 'FOB Tokyo / Payment Terms: Net 30 USD Wire',
        accountId: accUs.id,
        opportunityId: overseasOppMap['OPP-2026-014'] ?? null,
        items: {
          create: [
            {
              productName: 'EV Inverter Evaluation Board Kit (Rev.3)',
              quantity: 5,
              unitPrice: 12000,
              subtotal: 60000,
            },
            {
              productName: 'Custom CAN-FD Firmware & Thermal Verification Report',
              quantity: 1,
              unitPrice: 25000,
              subtotal: 25000,
            },
          ],
        },
      },
    });
  }

  const existingEuQuote = await prisma.quote.findUnique({ where: { quoteNumber: 'QT-2026-015' } });
  if (!existingEuQuote) {
    await prisma.quote.create({
      data: {
        quoteNumber: 'QT-2026-015',
        title: 'RheinGrid 高電圧パワーユニット第1期見積 (EUR)',
        status: 'PRESENTED',
        issueDate: daysFromNow(-3),
        validUntil: daysFromNow(30),
        totalAmount: 320000,
        currency: 'EUR',
        notes: 'DDP Munich / CE Certified / Payment Terms: Net 45 EUR SEPA',
        accountId: accEu.id,
        opportunityId: overseasOppMap['OPP-2026-015'] ?? null,
        items: {
          create: [
            {
              productName: 'High-Voltage Grid Storage Power Unit (EU Spec)',
              quantity: 160,
              unitPrice: 1850,
              subtotal: 296000,
            },
            {
              productName: 'On-site Commissioning & CE Documentation Package',
              quantity: 1,
              unitPrice: 24000,
              subtotal: 24000,
            },
          ],
        },
      },
    });
  }

  // Overseas Activities
  const overseasActivities = [
    {
      type: 'ONLINE',
      subject: 'Vertex Auto 熱衝撃試験レビュー・USD評価見積すり合わせ',
      description:
        'Michael Chen VPおよびREP中川代表とWeb会議。評価ボード5台($85,000)の仕様で合意し、今月中のPO発行見込み。量産($480,000)に向け来月熱試験データを提出予定。',
      activityDate: daysFromNow(-2),
      nextActionDate: daysFromNow(5),
      attendees: 'Michael Chen (VP), Sarah Miller (Purchasing)',
      companions: 'パシフィック・テック・レップス 中川氏',
      accountId: accUs.id,
      opportunityId: overseasOppMap['OPP-2026-013'] ?? null,
      ownerId: suzuki?.id ?? null,
    },
    {
      type: 'ONLINE',
      subject: 'RheinGrid ミュンヘン本社 EUR建て供給条件・CE認証確認',
      description:
        'Lukas Weber氏・Hannah Becker氏と協議。DDPミュンヘン納期条件および€320,000の最終見積構成に前向きな回答を獲得。来週法務レビューへ進行予定。',
      activityDate: daysFromNow(-1),
      nextActionDate: daysFromNow(4),
      attendees: 'Lukas Weber (Head of Power Systems), Hannah Becker',
      accountId: accEu.id,
      opportunityId: overseasOppMap['OPP-2026-015'] ?? null,
      ownerId: suzuki?.id ?? null,
    },
  ];
  for (const act of overseasActivities) {
    const exists = await prisma.activity.findFirst({
      where: { subject: act.subject, accountId: act.accountId },
      select: { id: true },
    });
    if (!exists) {
      await prisma.activity.create({
        data: { ...act, status: 'COMPLETED' },
      });
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
