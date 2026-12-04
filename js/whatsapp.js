/**
 * DJ THULARA - WhatsApp Order Integration
 * 
 * Formats the customer's selected songs into the official DJ THULARA
 * order template and opens WhatsApp using the official wa.me format.
 */

import { formatCurrency } from './utils.js';

/**
 * Clean phone number into international digits-only format required by wa.me
 * Example: "+94 77 123 4567" -> "94771234567"
 */
export function sanitizePhoneNumber(phone) {
  if (!phone) return "94771234567"; // default fallback
  return phone.replace(/[^0-9]/g, "");
}

/**
 * Generates the formatted order text
 */
export function formatOrderMessage(selectedSongs, currency = "Rs.") {
  if (!selectedSongs || selectedSongs.length === 0) return "";

  const totalAmount = selectedSongs.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
  const songLines = selectedSongs
    .map((song, index) => `${index + 1}. ${song.name} - ${formatCurrency(song.price, currency)}`)
    .join("\n");

  const message = 
`NEW MUSIC ORDER

Hello DJ THULARA!

I would like to purchase the following songs:

${songLines}

Total Songs: ${selectedSongs.length}
Total Amount: ${formatCurrency(totalAmount, currency)}

Please let me know how to proceed with payment and delivery.`;

  return message;
}

/**
 * Opens WhatsApp with the populated order message
 */
export function launchWhatsAppOrder(selectedSongs, whatsappNumber, currency = "Rs.") {
  if (!selectedSongs || selectedSongs.length === 0) {
    throw new Error("No songs selected to order.");
  }

  const cleanPhone = sanitizePhoneNumber(whatsappNumber);
  const message = formatOrderMessage(selectedSongs, currency);
  const encodedMessage = encodeURIComponent(message);
  const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodedMessage}`;

  // Open in new tab or native WhatsApp app
  window.open(whatsappUrl, "_blank", "noopener,noreferrer");

  return {
    url: whatsappUrl,
    message,
    phone: cleanPhone
  };
}
