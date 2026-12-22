export interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_subscription_id: string;
  razorpay_signature: string;
}

export interface RazorpayOrderSuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutOptions {
  key: string;
  subscription_id?: string;
  order_id?: string;
  amount?: number;
  currency?: string;
  name: string;
  description: string;
  prefill?: {
    name?: string;
    email?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: any) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

const RAZORPAY_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_URL}"]`,
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function openRazorpaySubscriptionCheckout(params: {
  keyId: string;
  subscriptionId: string;
  organizationName: string;
  planName: string;
  email?: string;
  username?: string;
  onSuccess: (response: RazorpaySuccessResponse) => void;
  onDismiss?: () => void;
}): Promise<void> {
  const loaded = await loadRazorpayCheckoutScript();
  if (!loaded || !window.Razorpay) {
    throw new Error('Unable to load Razorpay Checkout script. Please check your internet connection.');
  }

  const rzp = new window.Razorpay({
    key: params.keyId,
    subscription_id: params.subscriptionId,
    name: 'Inquizia AI',
    description: `${params.planName} Plan (${params.organizationName})`,
    prefill: {
      name: params.username,
      email: params.email,
    },
    theme: {
      color: '#1b6c80',
    },
    handler: params.onSuccess,
    modal: {
      ondismiss: params.onDismiss,
    },
  });

  rzp.open();
}

export async function openRazorpayOrderCheckout(params: {
  keyId: string;
  orderId: string;
  amountInrPaise: number;
  organizationName: string;
  packName: string;
  email?: string;
  username?: string;
  onSuccess: (response: RazorpayOrderSuccessResponse) => void;
  onDismiss?: () => void;
}): Promise<void> {
  const loaded = await loadRazorpayCheckoutScript();
  if (!loaded || !window.Razorpay) {
    throw new Error('Unable to load Razorpay Checkout script. Please check your internet connection.');
  }

  const rzp = new window.Razorpay({
    key: params.keyId,
    order_id: params.orderId,
    amount: params.amountInrPaise,
    currency: 'INR',
    name: 'Inquizia AI',
    description: `AI Credit Top-Up (${params.packName}) for ${params.organizationName}`,
    prefill: {
      name: params.username,
      email: params.email,
    },
    theme: {
      color: '#1b6c80',
    },
    handler: params.onSuccess,
    modal: {
      ondismiss: params.onDismiss,
    },
  });

  rzp.open();
}
