import nodemailer from "nodemailer";
import { requireDependency, StoreError } from "./http";

function smtpConfig() {
  const { SMTP_HOST, SMTP_PORT = "465", SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env;
  const port = Number(SMTP_PORT);
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !MAIL_FROM || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { host: SMTP_HOST, port, user: SMTP_USER, pass: SMTP_PASS, from: MAIL_FROM };
}

export function requireMailConfig() {
  return requireDependency(smtpConfig(), "Dịch vụ gửi email chưa được cấu hình.");
}

async function sendMail(toEmail: string, subject: string, text: string) {
  const config = requireMailConfig();
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    requireTLS: config.port !== 465,
    auth: { user: config.user, pass: config.pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  try {
    const result = await transport.sendMail({ from: config.from, to: [toEmail], subject, text });
    if (result.accepted.length !== 1) throw new Error("Recipient rejected");
    return { messageId: result.messageId };
  } catch {
    throw new StoreError(502, "Không thể gửi email lúc này. Vui lòng thử lại.", "EMAIL_FAILED");
  } finally {
    transport.close();
  }
}

export async function sendVerificationEmail(email: string, code: string) {
  return sendMail(email, "Mã xác thực Bách Hóa Như Ngọc", [
    `Mã xác thực tài khoản: ${code}`,
    "Mã có hiệu lực trong 10 phút và chỉ dùng một lần.",
    "Nếu bạn không yêu cầu mã này, bạn có thể bỏ qua email.",
  ].join("\n"));
}

export interface OrderConfirmation {
  toEmail: string;
  orderCode: string;
  items: { name: string; quantity: number; unitPriceVnd: number }[];
  totalVnd: number;
}

export function formatOrderEmail(order: OrderConfirmation) {
  const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
  if (!/^[^\s,@;<>]+@[^\s,@;<>]+\.[^\s,@;<>]+$/.test(order.toEmail)
    || !/^[a-z0-9_-]{1,64}$/i.test(order.orderCode) || !order.items.length
    || !Number.isSafeInteger(order.totalVnd) || order.totalVnd < 0
    || order.items.some(({ name, quantity, unitPriceVnd }) =>
      !name.trim() || /[\r\n]/.test(name) || !Number.isSafeInteger(quantity) || quantity < 1
      || !Number.isSafeInteger(unitPriceVnd) || unitPriceVnd < 0)) {
    throw new StoreError(400, "Dữ liệu gửi email đơn hàng không hợp lệ.");
  }
  return {
    subject: `Xác nhận đơn hàng ${order.orderCode} | Bách Hóa Như Ngọc`,
    text: [
      `Bách Hóa Như Ngọc đã nhận đơn ${order.orderCode}.`,
      "",
      ...order.items.map(({ name, quantity, unitPriceVnd }) => `${name} × ${quantity} — ${vnd.format(unitPriceVnd)}/đơn vị`),
      "",
      `Tổng thanh toán: ${vnd.format(order.totalVnd)}`,
      "Cảm ơn bạn đã mua hàng!",
    ].join("\n"),
  };
}

export async function sendOrderConfirmation(order: OrderConfirmation) {
  const { subject, text } = formatOrderEmail(order);
  return sendMail(order.toEmail, subject, text);
}
