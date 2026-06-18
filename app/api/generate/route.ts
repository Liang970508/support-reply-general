import { NextRequest, NextResponse } from 'next/server';

type Language = 'zh' | 'ms' | 'en';
type RiskLevel = '低' | '中' | '高' | '紧急';

function parseAmount(amount: string): number {
  const match = (amount || '').replace(/,/g, '').match(/[\d.]+/);
  return match ? parseFloat(match[0]) : 0;
}

function getAssignedTeam(issueType: string, lang: Language): string {
  const map: Record<string, Record<Language, string>> = {
    '付款状态查询': { zh: '付款处理团队', ms: 'Pasukan Pemprosesan Pembayaran', en: 'Payments Team' },
    '付款记录缺失': { zh: '付款处理团队', ms: 'Pasukan Pemprosesan Pembayaran', en: 'Payments Team' },
    '账户验证问题': { zh: '账户管理团队', ms: 'Pasukan Pengurusan Akaun', en: 'Account Management Team' },
    '促销或奖金争议': { zh: '促销审核团队', ms: 'Pasukan Semakan Promosi', en: 'Promotions Team' },
    '账户登录问题': { zh: '技术支持团队', ms: 'Pasukan Sokongan Teknikal', en: 'Technical Support Team' },
  };
  const fallback: Record<Language, string> = { zh: '一般客服团队', ms: 'Pasukan Sokongan Am', en: 'General Support Team' };
  return map[issueType]?.[lang] ?? fallback[lang];
}

function getRecommendedStatus(risk: RiskLevel, lang: Language): string {
  const map: Record<RiskLevel, Record<Language, string>> = {
    '低': { zh: '待处理', ms: 'Menunggu Tindakan', en: 'Pending' },
    '中': { zh: '处理中', ms: 'Dalam Proses', en: 'In Progress' },
    '高': { zh: '待上报', ms: 'Sedia Untuk Dieskalasi', en: 'Pending Escalation' },
    '紧急': { zh: '已升级', ms: 'Dieskalasi', en: 'Escalated' },
  };
  return map[risk]?.[lang] ?? map['中'][lang];
}

function getHighRiskWarning(risk: RiskLevel, amountNum: number, lang: Language): string | null {
  if (risk !== '高' && risk !== '紧急') return null;
  const largeAmount = amountNum >= 500;
  const warnings: Record<'高' | '紧急', Record<Language, string>> = {
    '高': {
      zh: `高风险案件：处理前须获主管批准。${largeAmount ? `涉及金额较大，须启动额外审核流程。` : ''}请详细记录所有沟通内容，切勿独立承诺任何结果。`,
      ms: `Kes Risiko Tinggi: Dapatkan kelulusan penyelia sebelum meneruskan. ${largeAmount ? `Jumlah yang terlibat besar, perlu proses semakan tambahan. ` : ''}Rekodkan semua komunikasi dengan terperinci dan jangan buat sebarang komitmen secara sendiri.`,
      en: `High-Risk Case: Supervisor approval required before proceeding. ${largeAmount ? `Large amount involved — additional review process required. ` : ''}Document all communications thoroughly. Do not make any independent commitments.`,
    },
    '紧急': {
      zh: `紧急案件：立即停止独立处理，马上上报主管。${largeAmount ? `涉及大额交易，须立即启动大额审核流程。` : ''}严格按照紧急处理程序操作，所有步骤须有记录。`,
      ms: `Kes Kritikal: Hentikan pemprosesan sendiri serta-merta dan laporkan kepada penyelia. ${largeAmount ? `Melibatkan transaksi besar — aktifkan prosedur semakan transaksi besar dengan segera. ` : ''}Ikuti prosedur kecemasan dengan ketat dan dokumenkan setiap langkah.`,
      en: `Critical Case: Stop all independent handling immediately and escalate to supervisor now. ${largeAmount ? `Large transaction involved — activate large-amount review protocol immediately. ` : ''}Follow emergency procedures strictly. All steps must be documented.`,
    },
  };
  return warnings[risk][lang];
}

function getEscalationChecklist(issueType: string, risk: RiskLevel, amountNum: number, lang: Language): string[] {
  const lists: Record<string, Record<Language, string[]>> = {
    '付款状态查询': {
      zh: ['核实客户提供的交易参考编号', '在支付系统中检查当前交易状态', '确认银行或支付网关的标准处理时间', '如超过 48 小时仍未到账，提交付款处理团队跟进'],
      ms: ['Sahkan nombor rujukan transaksi yang diberikan pelanggan', 'Semak status transaksi semasa dalam sistem pembayaran', 'Pastikan masa pemprosesan standard bank atau gerbang pembayaran', 'Jika melebihi 48 jam, hantar kepada Pasukan Pemprosesan Pembayaran'],
      en: ['Verify the transaction reference number provided by the customer', 'Check the current transaction status in the payment system', 'Confirm standard processing time with the bank or payment gateway', 'If unresolved after 48 hours, submit to Payments Team for follow-up'],
    },
    '付款记录缺失': {
      zh: ['要求客户提供付款凭证（转账截图或银行收据）', '在系统中核查该时间段内所有交易记录', '检查是否存在重复扣款或交易失败记录', '与支付网关确认该笔交易是否已成功处理'],
      ms: ['Minta bukti pembayaran daripada pelanggan (tangkapan skrin atau resit bank)', 'Semak semua rekod transaksi bagi tempoh masa berkenaan dalam sistem', 'Periksa sama ada terdapat caj berganda atau rekod kegagalan transaksi', 'Sahkan dengan gerbang pembayaran sama ada transaksi berjaya diproses'],
      en: ['Request proof of payment from customer (transfer screenshot or bank receipt)', 'Review all transaction records for the relevant time period in the system', 'Check for duplicate charges or failed transaction records', 'Confirm with payment gateway whether the transaction was successfully processed'],
    },
    '账户验证问题': {
      zh: ['检查账户当前验证状态及历史记录', '核实客户提交的身份证明文件是否完整', '确认系统是否存在验证流程技术故障', '如文件完整但验证仍失败，上报账户管理团队'],
      ms: ['Semak status pengesahan akaun semasa dan rekod sejarah', 'Sahkan kelengkapan dokumen pengenalan diri yang diserahkan pelanggan', 'Pastikan tiada gangguan teknikal dalam proses pengesahan sistem', 'Jika dokumen lengkap tetapi pengesahan gagal, laporkan kepada Pasukan Pengurusan Akaun'],
      en: ['Check the current account verification status and history', 'Verify that submitted identity documents are complete and valid', 'Confirm there are no technical issues in the system verification process', 'If documents are complete but verification still fails, escalate to Account Management Team'],
    },
    '促销或奖金争议': {
      zh: ['核对客户账户是否符合该促销活动的参与条件', '仔细核查促销条款、条件及有效日期', '检查客户的促销申请历史记录', '如客户符合条件但未获奖励，提交促销审核团队处理'],
      ms: ['Semak sama ada akaun pelanggan memenuhi syarat penyertaan promosi', 'Semak terma, syarat dan tarikh tamat luput promosi dengan teliti', 'Semak sejarah permohonan promosi pelanggan', 'Jika pelanggan layak tetapi tidak menerima ganjaran, hantar kepada Pasukan Semakan Promosi'],
      en: ['Verify if customer account meets the eligibility criteria for the promotion', 'Carefully review promotion terms, conditions and expiry date', "Check the customer's promotion application history", 'If eligible but reward not received, submit to Promotions Team for resolution'],
    },
    '账户登录问题': {
      zh: ['确认客户账户状态是否正常（未被锁定或停用）', '检查账户是否因多次登录失败被临时锁定', '引导客户通过官方渠道进行密码重置', '如为系统性技术问题，记录详情并上报技术支持团队'],
      ms: ['Sahkan status akaun pelanggan sama ada normal (tidak dikunci atau digantung)', 'Semak sama ada akaun dikunci sementara akibat percubaan log masuk yang gagal', 'Pandu pelanggan menetapkan semula kata laluan melalui saluran rasmi', 'Jika masalah teknikal sistemik, rekod butiran dan laporkan kepada Pasukan Sokongan Teknikal'],
      en: ['Confirm account status is normal (not locked or suspended)', 'Check if account was temporarily locked due to multiple failed login attempts', 'Guide customer through the official password reset process', 'If a systemic technical issue, document details and escalate to Technical Support Team'],
    },
  };

  const base = lists[issueType]?.[lang] ?? lists['付款状态查询'][lang];

  if ((risk === '高' || risk === '紧急') && amountNum >= 500) {
    const extra: Record<Language, string> = {
      zh: `涉及金额 ${amountNum} 元，须启动大额交易审核流程并取得主管签核`,
      ms: `Jumlah yang terlibat ${amountNum} — aktifkan prosedur semakan transaksi besar dan dapatkan kelulusan penyelia`,
      en: `Amount ${amountNum} involved — initiate large transaction review protocol and obtain supervisor sign-off`,
    };
    return [...base, extra[lang]];
  }

  return base;
}

function buildCustomerReply(p: {
  issueType: string; tone: string; lang: Language;
  caseId: string; customerId: string; amount: string; caseDetails: string;
}): string {
  const { issueType, tone, lang, caseId, amount } = p;

  const ref: Record<Language, string> = {
    zh: caseId ? `（案件编号：${caseId}）` : '',
    ms: caseId ? ` (No. Kes: ${caseId})` : '',
    en: caseId ? ` (Case ID: ${caseId})` : '',
  };

  const openings: Record<Language, Record<string, string>> = {
    zh: {
      '专业': `尊敬的客户，\n\n感谢您联系我们的客服团队${ref.zh}。我们已收到您的请求，并将认真跟进处理。`,
      '友善': `您好！\n\n感谢您联系我们${ref.zh}，很高兴为您提供协助！我们完全理解您的情况，请放心。`,
      '坚定且依据规定': `尊敬的客户，\n\n感谢您的来信${ref.zh}。请注意，我们将严格依据公司政策及服务条款处理您的请求。`,
      '简短直接': `您好${ref.zh}，`,
      '亲切本土': `你好！感谢联系我们${ref.zh}，放心 lah，我们会帮你跟进的！`,
      '口语随性': `你好！收到你的问题了${ref.zh}，我来帮你看看。`,
      '道歉优先': `非常抱歉给您带来不便${ref.zh}，对于您遇到的问题我们深感遗憾，会马上认真跟进处理。`,
    },
    ms: {
      '专业': `Pelanggan yang dihormati,\n\nTerima kasih kerana menghubungi pasukan sokongan kami${ref.ms}. Kami telah menerima permintaan anda dan akan memprosesnya dengan segera.`,
      '友善': `Hai!\n\nTerima kasih kerana menghubungi kami${ref.ms}. Kami gembira dapat membantu anda! Kami memahami situasi anda sepenuhnya.`,
      '坚定且依据规定': `Pelanggan yang dihormati,\n\nTerima kasih atas mesej anda${ref.ms}. Sila ambil maklum bahawa kami akan memproses permintaan anda mengikut dasar syarikat dan terma perkhidmatan yang ditetapkan.`,
      '简短直接': `Hai${ref.ms},`,
      '亲切本土': `Hai! Terima kasih hubungi kami${ref.ms}. Jangan risau, kami akan uruskan untuk anda ya!`,
      '口语随性': `Hai! Kami dah terima masalah anda${ref.ms}. Biar kami tengok dulu ye.`,
      '道歉优先': `Kami memohon maaf yang sebesar-besarnya atas kesulitan ini${ref.ms}. Kami amat kesal dengan pengalaman anda dan akan menguruskannya dengan segera.`,
    },
    en: {
      '专业': `Dear Valued Customer,\n\nThank you for contacting our support team${ref.en}. We have received your request and will process it promptly.`,
      '友善': `Hi there!\n\nThank you for reaching out to us${ref.en}. We're happy to help! We completely understand your situation.`,
      '坚定且依据规定': `Dear Customer,\n\nThank you for your message${ref.en}. Please note that we will process your request strictly in accordance with our company policies and terms of service.`,
      '简短直接': `Hi${ref.en},`,
      '亲切本土': `Hey! Thanks for reaching out${ref.en}. Don't worry lah, we'll sort this out for you!`,
      '口语随性': `Hey there! Got your message${ref.en}. Let me look into this for you.`,
      '道歉优先': `We sincerely apologise for the inconvenience caused${ref.en}. We are truly sorry for the experience you've had and will address this right away.`,
    },
  };

  const amtNote: Record<Language, string> = {
    zh: amount ? `（涉及金额：${amount}）` : '',
    ms: amount ? ` (jumlah: ${amount})` : '',
    en: amount ? ` (amount: ${amount})` : '',
  };

  const bodies: Record<string, Record<Language, string>> = {
    '付款状态查询': {
      zh: `关于您的付款状态查询${amtNote.zh}，我们正在系统中核查您的交易记录。付款通常需要 1 至 3 个工作日完成处理。如超过此期限仍未到账，我们将进一步协调相关部门为您跟进解决。`,
      ms: `Berhubung pertanyaan status pembayaran anda${amtNote.ms}, kami sedang menyemak rekod transaksi anda dalam sistem. Pembayaran biasanya mengambil masa 1 hingga 3 hari bekerja untuk diproses. Sekiranya masih belum dikreditkan selepas tempoh tersebut, kami akan mengambil tindakan lanjut untuk menyelesaikan isu ini.`,
      en: `Regarding your payment status inquiry${amtNote.en}, we are currently reviewing your transaction records in our system. Payments typically take 1 to 3 business days to process. If it has not been credited after this period, we will coordinate with the relevant departments to follow up and resolve this for you.`,
    },
    '付款记录缺失': {
      zh: `关于您反映的付款记录缺失问题${amtNote.zh}，对此造成的不便我们深感抱歉。我们已将此情况提交付款处理团队进行详细调查。烦请您提供付款凭证（如转账截图或银行收据），以便加快核查进度。我们将在 1 至 2 个工作日内给予明确答复。`,
      ms: `Berhubung isu rekod pembayaran yang hilang yang anda laporkan${amtNote.ms}, kami memohon maaf atas kesulitan ini. Kami telah menyerahkan perkara ini kepada Pasukan Pemprosesan Pembayaran untuk siasatan terperinci. Sila berikan bukti pembayaran (seperti tangkapan skrin atau resit bank) bagi mempercepatkan semakan kami. Kami akan memberikan maklum balas yang jelas dalam 1 hingga 2 hari bekerja.`,
      en: `Regarding the missing payment record you have reported${amtNote.en}, we sincerely apologise for the inconvenience. We have submitted this to our Payments Processing Team for a detailed investigation. Please provide proof of payment (such as a transfer screenshot or bank receipt) to help us expedite the review. We will provide a clear response within 1 to 2 business days.`,
    },
    '账户验证问题': {
      zh: `关于您的账户验证问题，我们已收到您的信息并正在核查账户状态。账户验证通常需要您提供有效的身份证明文件。如您已提交相关文件，我们的账户管理团队将尽快完成审核。如有任何文件缺漏，我们将及时通知您。`,
      ms: `Berhubung isu pengesahan akaun anda, kami telah menerima maklumat anda dan sedang menyemak status akaun. Pengesahan akaun biasanya memerlukan dokumen pengenalan diri yang sah. Jika anda telah menghantar dokumen berkenaan, pasukan pengurusan akaun kami akan menyelesaikan semakan dengan segera. Kami akan memaklumkan anda sekiranya terdapat dokumen yang perlu dilengkapi.`,
      en: `Regarding your account verification issue, we have received your information and are reviewing your account status. Account verification typically requires valid identity documents. If you have already submitted the relevant documents, our Account Management Team will complete the review as soon as possible. We will notify you if any documents are missing.`,
    },
    '促销或奖金争议': {
      zh: `关于您反映的促销或奖金争议${amtNote.zh}，我们已将您的案件提交促销审核团队进行详细核查。我们将仔细审阅相关促销条款，确保您的账户获得应有权益。促销审核通常需要 3 至 5 个工作日。如最终确认您符合条件，奖励将在审核完成后即时发放。`,
      ms: `Berhubung pertikaian promosi atau bonus yang anda laporkan${amtNote.ms}, kami telah menyerahkan kes anda kepada Pasukan Semakan Promosi untuk semakan terperinci. Kami akan menyemak terma promosi berkaitan untuk memastikan akaun anda menerima manfaat yang sepatutnya. Semakan promosi biasanya mengambil masa 3 hingga 5 hari bekerja. Jika anda disahkan layak, ganjaran akan diberikan segera selepas semakan selesai.`,
      en: `Regarding the promotion or bonus dispute you have raised${amtNote.en}, we have submitted your case to our Promotions Review Team for a detailed examination. We will carefully review the relevant promotion terms to ensure your account receives the benefits you are entitled to. Promotion reviews typically take 3 to 5 business days. If confirmed eligible, the reward will be issued immediately after the review is complete.`,
    },
    '账户登录问题': {
      zh: `关于您的账户登录问题，我们完全理解这给您带来的不便。请先尝试使用「忘记密码」功能通过注册邮箱重置密码。若问题仍未解决，您的账户可能因安全原因被临时锁定，我们的技术支持团队将为您进一步排查。请确保使用最新版本的应用程序，并在稳定的网络环境下尝试登录。`,
      ms: `Berhubung masalah log masuk akaun anda, kami memahami sepenuhnya ketidakselesaan yang dialami. Sila cuba gunakan fungsi "Lupa Kata Laluan" untuk menetapkan semula kata laluan melalui e-mel berdaftar anda. Jika masalah masih berterusan, akaun anda mungkin dikunci sementara atas sebab keselamatan, dan pasukan sokongan teknikal kami akan menyiasat lebih lanjut. Sila pastikan anda menggunakan versi aplikasi terkini dan cuba log masuk dalam persekitaran rangkaian yang stabil.`,
      en: `Regarding your account login issue, we fully understand the inconvenience this has caused. Please first try using the "Forgot Password" feature to reset your password via your registered email. If the issue persists, your account may have been temporarily locked for security reasons, and our Technical Support Team will investigate further. Please ensure you are using the latest version of the application and try logging in on a stable network connection.`,
    },
  };

  const closings: Record<Language, Record<string, string>> = {
    zh: {
      '专业': `\n\n如有任何疑问，请随时联系我们。感谢您的耐心配合。\n\n此致\n客服团队`,
      '友善': `\n\n如有任何问题，随时告诉我们，我们随时为您服务！\n\n祝一切顺利\n客服团队`,
      '坚定且依据规定': `\n\n请注意，本次处理结果将严格以公司政策及相关条款为依据。如需了解详情，请参阅我们的服务条款。\n\n此致\n客服团队`,
      '简短直接': `\n\n有问题再联系我们。\n客服团队`,
      '亲切本土': `\n\n有什么不明白随时告诉我们 lah，我们在这里帮你！\n\n客服团队`,
      '口语随性': `\n\n有其他问题随时来找我们，没问题的！\n\n客服团队`,
      '道歉优先': `\n\n再次为造成的不便深表歉意。如有任何疑问，请随时联系我们。\n\n此致\n客服团队`,
    },
    ms: {
      '专业': `\n\nJika ada sebarang pertanyaan, sila hubungi kami pada bila-bila masa. Terima kasih atas kesabaran anda.\n\nYang benar,\nPassukan Sokongan Pelanggan`,
      '友善': `\n\nJika ada sebarang soalan, beritahu kami sahaja! Kami sentiasa di sini untuk membantu.\n\nSalam mesra,\nPassukan Sokongan Pelanggan`,
      '坚定且依据规定': `\n\nSila ambil maklum bahawa keputusan kami akan berdasarkan dasar syarikat dan terma yang berkaitan. Untuk maklumat lanjut, sila rujuk terma perkhidmatan kami.\n\nYang benar,\nPassukan Sokongan Pelanggan`,
      '简短直接': `\n\nHubungi kami jika ada soalan lain.\nPassukan Sokongan`,
      '亲切本土': `\n\nKalau ada apa-apa yang tak faham, bagitahu kami je ya! Kami sentiasa sedia membantu.\n\nPassukan Sokongan`,
      '口语随性': `\n\nKalau ada masalah lain, jangan segan-segan hubungi kami ya!\n\nPassukan Sokongan`,
      '道歉优先': `\n\nSekali lagi kami memohon maaf atas kesulitan ini. Sila hubungi kami sekiranya ada sebarang pertanyaan.\n\nYang benar,\nPassukan Sokongan Pelanggan`,
    },
    en: {
      '专业': `\n\nIf you have any questions, please do not hesitate to contact us. Thank you for your patience.\n\nBest regards,\nCustomer Support Team`,
      '友善': `\n\nIf you have any questions, just let us know — we're always here to help!\n\nWarm regards,\nCustomer Support Team`,
      '坚定且依据规定': `\n\nPlease note that our resolution will be based strictly on company policy and relevant terms and conditions. For more information, please refer to our Terms of Service.\n\nBest regards,\nCustomer Support Team`,
      '简短直接': `\n\nLet us know if you need anything else.\nSupport Team`,
      '亲切本土': `\n\nAnything else you need, just let us know lah! We're always here.\n\nSupport Team`,
      '口语随性': `\n\nIf anything else comes up, just reach out — we've got you!\n\nSupport Team`,
      '道歉优先': `\n\nOnce again, we sincerely apologise for the inconvenience. Please don't hesitate to reach out if you have any questions.\n\nBest regards,\nCustomer Support Team`,
    },
  };

  const opening = openings[lang]?.[tone] ?? openings[lang]['专业'];
  const body = bodies[issueType]?.[lang] ?? bodies['付款状态查询'][lang];
  const closing = closings[lang]?.[tone] ?? closings[lang]['专业'];

  return `${opening}\n\n${body}${closing}`;
}

function buildInternalNote(p: {
  issueType: string; risk: RiskLevel; amount: string;
  caseId: string; customerId: string; caseDetails: string; lang: Language;
}): string {
  const { issueType, risk, amount, caseId, customerId, caseDetails, lang } = p;
  const amountNum = parseAmount(amount);
  const largFlag = amountNum >= 500;
  const hiRisk = risk === '高' || risk === '紧急';
  const snippet = caseDetails.slice(0, 120) + (caseDetails.length > 120 ? '…' : '');

  const t: Record<Language, string> = {
    zh: `[${issueType}] 案件 ${caseId || 'N/A'} · 客户编号 ${customerId || 'N/A'} · 风险：${risk}${amount ? ` · 金额：${amount}` : ''}${largFlag ? ' ⚠ 大额' : ''}。描述：${snippet}${hiRisk ? ' ｜ 高风险：须主管介入，勿独立承诺。' : ''}`,
    ms: `[${issueType}] Kes ${caseId || 'N/A'} · ID Pelanggan ${customerId || 'N/A'} · Risiko: ${risk}${amount ? ` · Jumlah: ${amount}` : ''}${largFlag ? ' ⚠ Jumlah besar' : ''}. Keterangan: ${snippet}${hiRisk ? ' | Risiko tinggi: Penyelia mesti terlibat, jangan buat komitmen sendiri.' : ''}`,
    en: `[${issueType}] Case ${caseId || 'N/A'} · Customer ${customerId || 'N/A'} · Risk: ${risk}${amount ? ` · Amount: ${amount}` : ''}${largFlag ? ' ⚠ Large amount' : ''}. Details: ${snippet}${hiRisk ? ' | High risk: Supervisor required. No independent commitments.' : ''}`,
  };
  return t[lang];
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { caseId, customerId, issueType, caseDetails, amount, language, tone, riskLevel } = body;

    const lang: Language = ['zh', 'ms', 'en'].includes(language) ? language as Language : 'zh';
    const risk: RiskLevel = ['低', '中', '高', '紧急'].includes(riskLevel) ? riskLevel as RiskLevel : '中';
    const amountNum = parseAmount(amount || '');

    return NextResponse.json({
      customerReply: buildCustomerReply({ issueType, tone, lang, caseId, customerId, amount, caseDetails }),
      internalNote: buildInternalNote({ issueType, risk, amount, caseId, customerId, caseDetails, lang }),
      escalationChecklist: getEscalationChecklist(issueType, risk, amountNum, lang),
      recommendedStatus: getRecommendedStatus(risk, lang),
      assignedTeam: getAssignedTeam(issueType, lang),
      highRiskWarning: getHighRiskWarning(risk, amountNum, lang),
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Generation failed' }, { status: 500 });
  }
}
