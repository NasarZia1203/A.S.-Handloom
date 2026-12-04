import nodemailer from 'nodemailer'

export interface OrderCustomerInfo {
  name: string
  phone: string
  email: string
  address: string
  landmark?: string
  city: string
  state: string
  pincode: string
  notes?: string
}

export interface OrderLineItem {
  code: string
  title: string
  quantity: number
  price: number
}

export interface OrderAlertPayload {
  orderId: string
  paymentId?: string
  paymentMethod: 'ONLINE_RAZORPAY' | 'WHATSAPP_ORDER'
  amountInInr: number
  itemsSummary: string
  items?: OrderLineItem[]
  customer: Partial<OrderCustomerInfo>
}

export interface NotificationResult {
  emailSent: boolean
  customerEmailSent: boolean
  whatsappSent: boolean
  smsSent: boolean
  errors: string[]
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function formatAddress(c: Partial<OrderCustomerInfo>): string {
  return [c.address, c.landmark, c.city, c.state, c.pincode].filter(Boolean).join(', ')
}

function buildTextSummary(payload: OrderAlertPayload): string {
  const methodLabel =
    payload.paymentMethod === 'ONLINE_RAZORPAY'
      ? `Online Paid (${payload.paymentId || 'Verified'})`
      : 'WhatsApp Order Request'
  const lines = [
    `NEW ORDER — A S HANDLOOM`,
    `Order ID: ${payload.orderId}`,
    `Method: ${methodLabel}`,
    `Total Amount: ₹${payload.amountInInr.toLocaleString('en-IN')}`,
    `Products: ${payload.itemsSummary}`,
    `Customer: ${payload.customer.name || 'N/A'}`,
    `Phone: ${payload.customer.phone || 'N/A'}`,
    `Email: ${payload.customer.email || 'N/A'}`,
    `Address: ${formatAddress(payload.customer) || 'N/A'}`,
  ]
  if (payload.customer.notes) {
    lines.push(`Notes: ${payload.customer.notes}`)
  }
  return lines.join('\n')
}

function getSmtpSettings() {
  const smtpHost = process.env.SMTP_HOST
  const smtpPort = Number(process.env.SMTP_PORT || '587')
  const smtpUser = process.env.SMTP_USER
  const smtpPass = process.env.SMTP_PASS
  const smtpFromEmail = process.env.SMTP_FROM_EMAIL || smtpUser
  const smtpFromName = process.env.SMTP_FROM_NAME || 'A S Handloom'
  const ownerAlertEmail = process.env.ORDER_ALERT_EMAIL || smtpFromEmail

  if (!smtpHost || !smtpUser || !smtpPass || !smtpFromEmail) {
    return null
  }

  return {
    smtpFromEmail,
    smtpFromName,
    ownerAlertEmail,
    createTransporter: () =>
      nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      }),
  }
}

export async function sendCustomerOtpEmail(params: {
  toEmail: string
  toName?: string
  otp: string
}): Promise<{ sent: boolean; error?: string }> {
  const smtp = getSmtpSettings()
  if (!smtp) {
    return { sent: false, error: 'Email service (SMTP) is not configured on this environment.' }
  }

  try {
    const transporter = smtp.createTransporter()
    const recipientName = escapeHtml(params.toName?.trim() || 'Patron')
    const safeOtp = escapeHtml(params.otp.trim())

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#1C1917;border:1px solid #ECE7E1;border-radius:10px;overflow:hidden;">
        <div style="background:#0F0E0D;color:#FFFFFF;padding:18px 22px;">
          <div style="font-size:11px;letter-spacing:2px;color:#D4AF37;text-transform:uppercase;">A S Handloom • Bhagalpur</div>
          <h2 style="margin:6px 0 0;font-size:18px;">Verify Your Checkout Email</h2>
        </div>
        <div style="padding:22px;line-height:1.6;">
          <p style="margin:0 0 12px;">Hello ${recipientName},</p>
          <p style="margin:0 0 16px;">Use the one-time verification code below to sign in and complete your order at A S Handloom:</p>
          <div style="text-align:center;margin:18px 0;padding:14px;background:#FAF8F5;border:1px dashed #D4AF37;border-radius:8px;">
            <span style="font-size:28px;font-weight:800;letter-spacing:8px;color:#111827;">${safeOtp}</span>
          </div>
          <p style="font-size:12.5px;color:#6E6259;margin:0;">This code expires in <strong>10 minutes</strong>. Do not share it with anyone.</p>
        </div>
      </div>`

    await transporter.sendMail({
      from: `"${smtp.smtpFromName}" <${smtp.smtpFromEmail}>`,
      to: params.toEmail,
      subject: `${params.otp} is your A S Handloom verification code`,
      text: `Hello ${params.toName || 'Patron'},\n\nYour A S Handloom checkout verification OTP is: ${params.otp}\n\nThis code is valid for 10 minutes.`,
      html,
    })

    return { sent: true }
  } catch (err: unknown) {
    return {
      sent: false,
      error: (err as Error)?.message || 'Failed to send verification email via SMTP.',
    }
  }
}

export async function sendOrderNotifications(
  payload: OrderAlertPayload
): Promise<NotificationResult> {
  const result: NotificationResult = {
    emailSent: false,
    customerEmailSent: false,
    whatsappSent: false,
    smsSent: false,
    errors: [],
  }

  const textSummary = buildTextSummary(payload)
  const fullAddress = formatAddress(payload.customer)

  // 1. SMTP Email via Nodemailer (Store Owner + Customer Confirmation)
  const smtp = getSmtpSettings()

  if (smtp) {
    try {
      const transporter = smtp.createTransporter()
      const { smtpFromEmail, smtpFromName, ownerAlertEmail } = smtp

      const itemsRowsHtml =
        payload.items && payload.items.length > 0
          ? payload.items
              .map(
                (item) => `
                <tr>
                  <td style="padding:8px;border-bottom:1px solid #ECE7E1;"><strong>${escapeHtml(item.code)}</strong></td>
                  <td style="padding:8px;border-bottom:1px solid #ECE7E1;">${escapeHtml(item.title)}</td>
                  <td style="padding:8px;border-bottom:1px solid #ECE7E1;text-align:center;">${item.quantity}</td>
                  <td style="padding:8px;border-bottom:1px solid #ECE7E1;text-align:right;">₹${(item.price * item.quantity).toLocaleString('en-IN')}</td>
                </tr>`
              )
              .join('')
          : `<tr><td colspan="4" style="padding:8px;">${escapeHtml(payload.itemsSummary)}</td></tr>`

      const ownerHtml = `
        <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#1C1917;border:1px solid #ECE7E1;border-radius:8px;overflow:hidden;">
          <div style="background:#1C1917;color:#FFFFFF;padding:18px 22px;">
            <div style="font-size:11px;letter-spacing:2px;color:#D4AF37;text-transform:uppercase;">A S Handloom • Order Alert</div>
            <h2 style="margin:6px 0 0;font-size:19px;">New Order Received • ₹${payload.amountInInr.toLocaleString('en-IN')}</h2>
          </div>
          <div style="padding:20px 22px;">
            <p style="margin:0 0 12px;"><strong>Order Reference:</strong> ${escapeHtml(payload.orderId)}<br/>
            <strong>Payment Status:</strong> ${payload.paymentMethod === 'ONLINE_RAZORPAY' ? `Paid Online (${escapeHtml(payload.paymentId || '')})` : 'WhatsApp Order Request'}</p>

            <h3 style="margin:18px 0 8px;font-size:14px;text-transform:uppercase;color:#8A7B6D;">Customer Details</h3>
            <p style="margin:0 0 14px;line-height:1.6;">
              <strong>Name:</strong> ${escapeHtml(payload.customer.name || 'N/A')}<br/>
              <strong>Phone / WhatsApp:</strong> ${escapeHtml(payload.customer.phone || 'N/A')}<br/>
              <strong>Email:</strong> ${escapeHtml(payload.customer.email || 'N/A')}<br/>
              <strong>Shipping Address:</strong> ${escapeHtml(fullAddress || 'N/A')}
              ${payload.customer.notes ? `<br/><strong>Notes:</strong> ${escapeHtml(payload.customer.notes)}` : ''}
            </p>

            <h3 style="margin:18px 0 8px;font-size:14px;text-transform:uppercase;color:#8A7B6D;">Ordered Items</h3>
            <table style="width:100%;border-collapse:collapse;font-size:13px;">
              <thead>
                <tr style="background:#FAF8F5;text-align:left;">
                  <th style="padding:8px;">Code</th>
                  <th style="padding:8px;">Product</th>
                  <th style="padding:8px;text-align:center;">Qty</th>
                  <th style="padding:8px;text-align:right;">Subtotal</th>
                </tr>
              </thead>
              <tbody>${itemsRowsHtml}</tbody>
              <tfoot>
                <tr>
                  <td colspan="3" style="padding:10px 8px;font-weight:700;text-align:right;">Total:</td>
                  <td style="padding:10px 8px;font-weight:700;text-align:right;">₹${payload.amountInInr.toLocaleString('en-IN')}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>`

      if (ownerAlertEmail) {
        await transporter.sendMail({
          from: `"${smtpFromName}" <${smtpFromEmail}>`,
          to: ownerAlertEmail,
          subject: `New Order ${payload.orderId} • ₹${payload.amountInInr.toLocaleString('en-IN')} (${payload.customer.name || 'Customer'})`,
          text: textSummary,
          html: ownerHtml,
        })
        result.emailSent = true
      }

      if (payload.customer.email && payload.customer.email.includes('@')) {
        const customerHtml = `
          <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#1C1917;border:1px solid #ECE7E1;border-radius:8px;overflow:hidden;">
            <div style="background:#1C1917;color:#FFFFFF;padding:18px 22px;">
              <div style="font-size:11px;letter-spacing:2px;color:#D4AF37;text-transform:uppercase;">A S Handloom • Bhagalpur</div>
              <h2 style="margin:6px 0 0;font-size:19px;">Thank You for Your Order, ${escapeHtml(payload.customer.name || 'Patron')}</h2>
            </div>
            <div style="padding:20px 22px;line-height:1.6;">
              <p>We have received your order <strong>${escapeHtml(payload.orderId)}</strong> for <strong>₹${payload.amountInInr.toLocaleString('en-IN')}</strong>.</p>
              <p style="padding:10px 14px;background:#ECFDF5;border:1px solid #A7F3D0;border-radius:6px;color:#065F46;font-weight:600;">
                FREE Standard Delivery in 4 to 6 working days across India. Tracking details will be shared on your WhatsApp/phone.
              </p>
              <p><strong>Delivery Address:</strong> ${escapeHtml(fullAddress || 'N/A')}</p>
              <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:12px;">
                <tbody>${itemsRowsHtml}</tbody>
              </table>
              <p style="font-size:12px;color:#6E6259;margin-top:18px;">
                Need assistance? Reply to this email or WhatsApp us at +91 97981 41494. Note: On customer-initiated returns where the company is not at fault, return shipping charges are borne by the customer.
              </p>
            </div>
          </div>`

        await transporter.sendMail({
          from: `"${smtpFromName}" <${smtpFromEmail}>`,
          to: payload.customer.email,
          subject: `Order Confirmed (${payload.orderId}) — A S Handloom`,
          text: `Thank you for ordering from A S Handloom!\n\n${textSummary}\n\nFREE Standard Delivery in 4 to 6 working days across India.`,
          html: customerHtml,
        })
        result.customerEmailSent = true
      }
    } catch (err: unknown) {
      result.errors.push(`SMTP: ${(err as Error)?.message || 'Failed to send email'}`)
    }
  }

  // 2. Owner WhatsApp Alert (CallMeBot Free OR Meta WhatsApp Cloud API)
  const callmebotPhone = process.env.CALLMEBOT_PHONE
  const callmebotKey = process.env.CALLMEBOT_APIKEY
  const waCloudToken = process.env.WHATSAPP_CLOUD_TOKEN
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID
  const waOwnerTo = process.env.WHATSAPP_OWNER_TO

  if (callmebotPhone && callmebotKey) {
    try {
      const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(
        callmebotPhone
      )}&text=${encodeURIComponent(textSummary)}&apikey=${encodeURIComponent(callmebotKey)}`
      const waRes = await fetch(url)
      if (waRes.ok) result.whatsappSent = true
    } catch (err: unknown) {
      result.errors.push(`CallMeBot: ${(err as Error)?.message || 'Failed'}`)
    }
  } else if (waCloudToken && waPhoneId && waOwnerTo) {
    try {
      const waRes = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${waCloudToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: waOwnerTo.replace(/[^0-9]/g, ''),
            type: 'text',
            text: { body: textSummary },
          }),
        }
      )
      if (waRes.ok) result.whatsappSent = true
    } catch (err: unknown) {
      result.errors.push(`WhatsAppCloud: ${(err as Error)?.message || 'Failed'}`)
    }
  }

  // 3. Optional SMS Alert (Fast2SMS or Twilio)
  const fast2SmsKey = process.env.FAST2SMS_API_KEY
  const fast2SmsTo = process.env.FAST2SMS_OWNER_TO || process.env.CALLMEBOT_PHONE
  const twilioSid = process.env.TWILIO_ACCOUNT_SID
  const twilioToken = process.env.TWILIO_AUTH_TOKEN
  const twilioFrom = process.env.TWILIO_FROM_NUMBER
  const twilioTo = process.env.TWILIO_OWNER_TO

  if (fast2SmsKey && fast2SmsTo) {
    try {
      const smsText = `A S Handloom Order ${payload.orderId} Rs.${payload.amountInInr} | ${payload.itemsSummary} | ${payload.customer.name || ''} ${payload.customer.phone || ''}`
      const smsRes = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: fast2SmsKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'q',
          message: smsText.slice(0, 160),
          numbers: fast2SmsTo.replace(/[^0-9]/g, '').slice(-10),
        }),
      })
      if (smsRes.ok) result.smsSent = true
    } catch (err: unknown) {
      result.errors.push(`Fast2SMS: ${(err as Error)?.message || 'Failed'}`)
    }
  } else if (twilioSid && twilioToken && twilioFrom && twilioTo) {
    try {
      const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64')
      const form = new URLSearchParams({
        To: twilioTo,
        From: twilioFrom,
        Body: textSummary.slice(0, 1500),
      })
      const smsRes = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      )
      if (smsRes.ok) result.smsSent = true
    } catch (err: unknown) {
      result.errors.push(`Twilio: ${(err as Error)?.message || 'Failed'}`)
    }
  }

  return result
}
