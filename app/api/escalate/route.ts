import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

function getSupervisorActions(riskLevel: string, issueType: string): string {
  if (riskLevel === '紧急') {
    return `
      <strong>立即行动（紧急）：</strong>
      <ol style="margin:8px 0 0;padding-left:20px;">
        <li>立即联系客服人员，停止独立处理此案件</li>
        <li>直接与客户联系，确认情况并作出承诺</li>
        <li>启动紧急审核流程，记录所有决策步骤</li>
        <li>在 <strong>1 小时内</strong>给予正式回应</li>
      </ol>`;
  }
  return `
    <strong>需要主管审批（高风险）：</strong>
    <ol style="margin:8px 0 0;padding-left:20px;">
      <li>审阅案件详情，确认是否需要特殊处理</li>
      <li>授权客服人员采取下一步行动</li>
      <li>监控案件进展，确保在 <strong>24 小时内</strong>解决</li>
      <li>如涉及大额交易，启动相关审核程序</li>
    </ol>`;
}

export async function POST(req: NextRequest) {
  try {
    const {
      caseId, customerId, issueType, riskLevel,
      assignedTeam, recommendedStatus, internalNote,
      escalationChecklist, highRiskWarning,
    } = await req.json();

    const supervisorEmail = process.env.SUPERVISOR_EMAIL;
    if (!supervisorEmail) {
      return NextResponse.json({ error: 'Supervisor email not configured' }, { status: 500 });
    }

    const riskColor = riskLevel === '紧急' ? '#dc2626' : '#d97706';
    const riskBg = riskLevel === '紧急' ? '#fee2e2' : '#fef3c7';

    const checklistHtml = (escalationChecklist as string[])
      .map((item) => `<li style="margin-bottom:6px;">☐ ${item}</li>`)
      .join('');

    const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;background:#f0f0f5;padding:20px;margin:0;">
  <div style="max-width:620px;margin:0 auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 10px rgba(0,0,0,0.12);">

    <div style="background:#1a1a2e;padding:20px 28px;">
      <p style="color:#C9A355;font-size:11px;margin:0 0 6px;letter-spacing:1px;text-transform:uppercase;">内部升级通知 — 仅供内部使用</p>
      <h1 style="color:#ffffff;font-size:20px;margin:0;">⚠ 案件升级通知</h1>
    </div>

    <div style="background:${riskBg};border-left:4px solid ${riskColor};padding:12px 28px;">
      <p style="color:${riskColor};font-weight:bold;margin:0;font-size:14px;">
        风险等级：${riskLevel}${highRiskWarning ? ' — ' + highRiskWarning : ''}
      </p>
    </div>

    <div style="padding:24px 28px;">

      <h2 style="font-size:13px;color:#555;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #eee;padding-bottom:8px;margin-top:0;">案件详情</h2>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:24px;">
        <tr style="border-bottom:1px solid #f5f5f5;">
          <td style="padding:7px 0;color:#888;width:42%;">案件编号</td>
          <td style="color:#111;font-weight:600;">${caseId || '—'}</td>
        </tr>
        <tr style="border-bottom:1px solid #f5f5f5;">
          <td style="padding:7px 0;color:#888;">客户参考编号</td>
          <td style="color:#111;font-weight:600;">${customerId || '—'}</td>
        </tr>
        <tr style="border-bottom:1px solid #f5f5f5;">
          <td style="padding:7px 0;color:#888;">问题类型</td>
          <td style="color:#111;font-weight:600;">${issueType}</td>
        </tr>
        <tr style="border-bottom:1px solid #f5f5f5;">
          <td style="padding:7px 0;color:#888;">风险等级</td>
          <td style="color:${riskColor};font-weight:700;">${riskLevel}</td>
        </tr>
        <tr style="border-bottom:1px solid #f5f5f5;">
          <td style="padding:7px 0;color:#888;">指派团队</td>
          <td style="color:#111;font-weight:600;">${assignedTeam}</td>
        </tr>
        <tr>
          <td style="padding:7px 0;color:#888;">当前状态</td>
          <td style="color:#111;font-weight:600;">${recommendedStatus}</td>
        </tr>
      </table>

      <h2 style="font-size:13px;color:#555;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #eee;padding-bottom:8px;">内部备注</h2>
      <div style="background:#f9f9f9;border-left:3px solid #C9A355;padding:12px 14px;font-size:13px;color:#333;margin-bottom:24px;border-radius:0 4px 4px 0;">
        ${internalNote}
      </div>

      <h2 style="font-size:13px;color:#555;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #eee;padding-bottom:8px;">升级处理清单</h2>
      <ul style="font-size:13px;color:#333;padding-left:20px;margin-bottom:24px;line-height:1.7;">
        ${checklistHtml}
      </ul>

      <h2 style="font-size:13px;color:#555;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #eee;padding-bottom:8px;">建议主管采取的行动</h2>
      <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:4px;padding:14px;font-size:13px;color:#333;">
        ${getSupervisorActions(riskLevel, issueType)}
      </div>

    </div>

    <div style="background:#f5f5f5;padding:12px 28px;text-align:center;border-top:1px solid #eee;">
      <p style="font-size:11px;color:#aaa;margin:0;">此邮件由客服回复生成器自动发送 — 仅供内部使用，请勿转发给客户</p>
    </div>

  </div>
</body>
</html>`;

    const { error } = await resend.emails.send({
      from: 'Support System <onboarding@resend.dev>',
      to: [supervisorEmail],
      subject: `[升级通知] ${riskLevel} 案件 ${caseId || 'N/A'} — ${issueType}`,
      html,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to send email' }, { status: 500 });
  }
}
