import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing authorization" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) return json({ error: "Unauthorized" }, 401);

    const { request_id, event } = await req.json();
    if (typeof request_id !== "string" || !["submitted", "reviewed"].includes(event)) {
      return json({ error: "Invalid request" }, 400);
    }

    const { data: actor } = await admin.from("profiles")
      .select("id, company_id, role, full_name, email")
      .eq("id", authData.user.id).maybeSingle();
    if (!actor) return json({ error: "Profile not found" }, 403);

    const { data: leave } = await admin.from("leave_requests")
      .select("id, company_id, employee_id, leave_type, start_date, end_date, days_count, status, reviewed_by")
      .eq("id", request_id).maybeSingle();
    if (!leave || leave.company_id !== actor.company_id) return json({ error: "Request not found" }, 404);

    const { data: employee } = await admin.from("employees")
      .select("id, full_name, profile_id")
      .eq("id", leave.employee_id).maybeSingle();
    if (!employee) return json({ error: "Employee not found" }, 404);

    const { data: company } = await admin.from("companies")
      .select("name, hr_notification_email")
      .eq("id", leave.company_id).single();

    let recipient = "";
    let title = "";
    let body = "";

    if (event === "submitted") {
      if (actor.role !== "employee" || employee.profile_id !== actor.id || leave.status !== "pending") {
        return json({ error: "Not allowed to notify this request" }, 403);
      }
      recipient = company?.hr_notification_email || "";
      title = "طلب إجازة جديد";
      body = `قام ${employee.full_name} بتقديم طلب ${leave.leave_type} من ${leave.start_date} إلى ${leave.end_date}.`;

      const { data: hrProfiles } = await admin.from("profiles")
        .select("id").eq("company_id", leave.company_id).eq("role", "hr");
      if (hrProfiles?.length) {
        await admin.from("notifications").insert(hrProfiles.map((p: { id: string }) => ({
          company_id: leave.company_id,
          recipient_profile_id: p.id,
          title,
          body,
        })));
      }
    } else {
      if (!["hr", "manager"].includes(actor.role) || leave.reviewed_by !== actor.id || !employee.profile_id) {
        return json({ error: "Not allowed to notify this review" }, 403);
      }
      const { data: employeeProfile } = await admin.from("profiles")
        .select("email").eq("id", employee.profile_id).maybeSingle();
      recipient = employeeProfile?.email || "";
      title = leave.status === "approved" ? "تمت الموافقة على طلب الإجازة" : "تم رفض طلب الإجازة";
      body = `تم تحديث طلب الإجازة الخاص بك إلى: ${leave.status === "approved" ? "مقبول" : "مرفوض"}.`;
      await admin.from("notifications").insert({
        company_id: leave.company_id,
        recipient_profile_id: employee.profile_id,
        title,
        body,
      });
    }

    const resendKey = Deno.env.get("RESEND_API_KEY");
    const mailFrom = Deno.env.get("MAIL_FROM");
    if (!recipient || !resendKey || !mailFrom) {
      return json({ ok: true, email_sent: false, reason: "Email settings are not configured" }, 503);
    }

    const appUrl = Deno.env.get("APP_URL") || "https://weedinginvite9-cloud.github.io/HR3/";
    const html = `<div style="font-family:Arial,sans-serif;line-height:1.7"><h2>${title}</h2><p>${body}</p><p><a href="${appUrl}">فتح نظام الإدارة</a></p></div>`;
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: mailFrom,
        to: [recipient],
        subject: title,
        html,
        text: `${body}\n\n${appUrl}`,
      }),
    });
    if (!emailResponse.ok) {
      const detail = await emailResponse.text();
      console.error("Resend error:", detail);
      return json({ ok: true, email_sent: false, reason: "Email provider rejected the message" }, 502);
    }
    return json({ ok: true, email_sent: true });
  } catch (error) {
    console.error(error);
    return json({ error: "Unexpected notification error" }, 500);
  }
});
