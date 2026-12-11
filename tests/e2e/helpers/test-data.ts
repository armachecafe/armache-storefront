/**
 * Mock data constants for E2E tests.
 * Used with page.route() to simulate API responses without a real backend.
 */

export const TEST_USER = {
  sub: 'user-123-abc',
  email: 'test@armachecafe.com',
  givenName: 'Juan',
  familyName: 'Pérez',
  phoneNumber: '+51999888777',
};

export const TEST_CREDENTIALS = {
  email: 'test@armachecafe.com',
  password: 'Test1234!',
};

export const MOCK_THEME = {
  theme: {
    primaryColor: '#6B4226',
    secondaryColor: '#8B5E3C',
    accentColor: '#D4A574',
    logoUrl: '/logo.png',
    storeTitle: 'Armache Café',
    storeSubtitle: 'Café de Especialidad',
    socialLinks: { instagram: 'https://instagram.com/armachecafe' },
  },
};

export const MOCK_CATEGORIES = {
  level1: [
    { categoryId: 'nuestro-cafe', name: 'Nuestro Café', slug: 'nuestro-cafe' },
    { categoryId: 'derivados', name: 'Derivados', slug: 'derivados' },
    { categoryId: 'metodos', name: 'Métodos', slug: 'metodos' },
  ],
  children: {},
};

export const MOCK_PRODUCTS = {
  items: [
    {
      productId: 'prod-001',
      slug: 'cafe-san-ignacio-250g',
      name: 'Café San Ignacio 250g',
      shortDescription: 'Tostado medio, notas de chocolate y cítricos',
      thumbnailUrl: '/products/cafe-san-ignacio.jpg',
      categoryId: 'nuestro-cafe',
      priceCents: 4500,
      inStock: true,
      featured: true,
      coffeeAttributes: { origin: 'San Ignacio', process: 'Lavado', roastLevel: 'Medio' },
    },
    {
      productId: 'prod-002',
      slug: 'cacao-nibs-100g',
      name: 'Nibs de Cacao 100g',
      shortDescription: 'Cacao puro tostado en nibs',
      thumbnailUrl: '/products/cacao-nibs.jpg',
      categoryId: 'derivados',
      priceCents: 2800,
      inStock: true,
      featured: true,
    },
  ],
  nextCursor: undefined,
};

export const MOCK_PRODUCT_DETAIL = {
  product: {
    productId: 'prod-001',
    slug: 'cafe-san-ignacio-250g',
    name: 'Café San Ignacio 250g',
    description: 'Café de especialidad de San Ignacio, Cajamarca. Tostado artesanal.',
    images: [{ url: '/products/cafe-san-ignacio.jpg', thumbnailUrl: '/products/cafe-san-ignacio-thumb.jpg', mediumUrl: '/products/cafe-san-ignacio-med.jpg', isPrimary: true }],
    variants: [
      { variantId: 'v1', name: '250g Grano', priceCents: 4500, inStock: true },
      { variantId: 'v2', name: '250g Molido', priceCents: 4500, inStock: true },
    ],
    coffeeAttributes: {
      species: 'Arábica',
      origin: 'San Ignacio, Cajamarca',
      altitude: 1800,
      process: 'Lavado',
      variety: 'Caturra',
      roastLevel: 'Medio',
      flavorNotes: ['Chocolate', 'Cítricos', 'Caramelo'],
    },
  },
  variants: [
    { variantId: 'v1', name: '250g Grano', priceCents: 4500, inStock: true },
    { variantId: 'v2', name: '250g Molido', priceCents: 4500, inStock: true },
  ],
};

export const MOCK_CART = {
  cart: {
    cartId: 'cart-001',
    items: [
      {
        itemId: 'item-001',
        sku: 'CAF-SI-250-G',
        name: 'Café San Ignacio 250g',
        variantName: 'Grano',
        thumbnailUrl: '/products/cafe-san-ignacio-thumb.jpg',
        priceCents: 4500,
        quantity: 2,
        subtotalCents: 9000,
      },
    ],
    itemCount: 2,
    subtotalCents: 9000,
  },
};

export const MOCK_EMPTY_CART = {
  cart: { cartId: 'cart-empty', items: [], itemCount: 0, subtotalCents: 0 },
};

export const MOCK_SHIPPING_QUOTES = {
  quotes: [
    { method: 'standard', label: 'Envío estándar', costCents: 1500, estimatedDays: 5 },
    { method: 'express', label: 'Envío express', costCents: 3000, estimatedDays: 2 },
  ],
};

export const MOCK_CHECKOUT_SESSION = {
  session: {
    sessionId: 'session-001',
    status: 'PENDING',
    totalCents: 10500,
    shippingCents: 1500,
    items: MOCK_CART.cart.items,
  },
};

export const MOCK_PROFILE = {
  profile: {
    userId: 'user-123-abc',
    email: 'test@armachecafe.com',
    givenName: 'Juan',
    familyName: 'Pérez',
    phoneNumber: '+51999888777',
    status: 'ACTIVE' as const,
    createdAt: '2026-05-01T00:00:00Z',
  },
};

export const MOCK_ADDRESSES = {
  addresses: [
    {
      addressId: 'addr-001',
      userId: 'user-123-abc',
      label: 'Casa',
      recipientName: 'Juan Pérez',
      street: 'Av. Javier Prado 1234',
      district: 'San Isidro',
      city: 'Lima',
      department: 'Lima',
      province: 'Lima',
      isDefault: true,
      createdAt: '2026-05-01T00:00:00Z',
      updatedAt: '2026-05-01T00:00:00Z',
    },
  ],
};

export const MOCK_ORDERS = {
  items: [
    {
      orderId: 'order-001',
      orderCode: 'ARM-2026-001',
      status: 'CONFIRMED' as const,
      displayStatus: 'PAID' as const,
      totalCents: 10500,
      itemCount: 2,
      createdAt: '2026-06-01T10:00:00Z',
    },
  ],
  nextCursor: undefined,
};

/**
 * Detalle fiel al backend REAL de GET /me/orders/{orderId} para la orden
 * ARM-2026-0026: nace con ORDER_CREATED, sigue ORDER_PENDING_PAYMENT y
 * ORDER_CONFIRMED; el backend deriva displayStatus por evento (S6) y el
 * badge muestra el displayStatus de la orden (S5).
 */
export const MOCK_ORDER_DETAIL = {
  order: {
    orderId: 'order-pend-001',
    orderCode: 'ARM-2026-026',
    status: 'CONFIRMED' as const,
    displayStatus: 'PAID' as const,
    totalCents: 5500,
    shippingCents: 0,
    items: [
      {
        sku: 'CAF-SI-250-G',
        name: 'Café San Ignacio 250g',
        quantity: 1,
        priceCents: 5500,
        subtotalCents: 5500,
      },
    ],
    timeline: [
      { status: 'PENDING_PAYMENT', displayStatus: 'RECEIVED', timestamp: '2026-12-10T19:14:27.000Z' },
      { status: 'PENDING_PAYMENT', displayStatus: 'PENDING_PAYMENT', timestamp: '2026-12-10T19:14:27.000Z' },
      { status: 'CONFIRMED', displayStatus: 'PAID', timestamp: '2026-12-10T23:48:35.000Z' },
    ],
    shippingAddress: {
      recipientName: 'Juan Pérez',
      street: 'Av. Larco 123',
      city: 'Miraflores',
      department: 'Lima',
    },
    createdAt: '2026-12-10T19:14:27.000Z',
  },
};

/** Respuesta sin `displayStatus` (backend viejo): el front lo deriva de `status`. */
export const MOCK_ORDER_DETAIL_LEGACY = {
  order: {
    orderId: 'order-pend-001',
    orderCode: 'ARM-2026-026',
    status: 'PENDING_PAYMENT' as const,
    totalCents: 5500,
    shippingCents: 0,
    items: [
      {
        sku: 'CAF-SI-250-G',
        name: 'Café San Ignacio 250g',
        quantity: 1,
        priceCents: 5500,
        subtotalCents: 5500,
      },
    ],
    timeline: [
      { status: 'CREATED', timestamp: '2026-12-10T19:14:27.000Z' },
      { status: 'PENDING_PAYMENT', timestamp: '2026-12-10T19:14:27.000Z' },
    ],
    shippingAddress: {
      recipientName: 'Juan Pérez',
      street: 'Av. Larco 123',
      city: 'Miraflores',
      department: 'Lima',
    },
    createdAt: '2026-12-10T19:14:27.000Z',
  },
};

/** Orden con la prueba de pago en revisión (S9: backend PENDING_PAYMENT + PROOF_RECEIVED). */
export const MOCK_ORDER_DETAIL_REVIEW = {
  order: {
    orderId: 'order-pend-001',
    orderCode: 'ARM-2026-026',
    status: 'PENDING_PAYMENT' as const,
    displayStatus: 'PAYMENT_REVIEW' as const,
    totalCents: 5500,
    shippingCents: 0,
    items: [
      {
        sku: 'CAF-SI-250-G',
        name: 'Café San Ignacio 250g',
        quantity: 1,
        priceCents: 5500,
        subtotalCents: 5500,
      },
    ],
    timeline: [
      { status: 'PENDING_PAYMENT', displayStatus: 'RECEIVED', timestamp: '2026-12-10T19:14:27.000Z' },
      { status: 'PENDING_PAYMENT', displayStatus: 'PENDING_PAYMENT', timestamp: '2026-12-10T19:14:27.000Z' },
      { status: 'PENDING_PAYMENT', displayStatus: 'PAYMENT_REVIEW', timestamp: '2026-12-10T23:48:35.000Z' },
    ],
    shippingAddress: {
      recipientName: 'Juan Pérez',
      street: 'Av. Larco 123',
      city: 'Miraflores',
      department: 'Lima',
    },
    createdAt: '2026-12-10T19:14:27.000Z',
  },
};

/**
 * Orden tras un rechazo: lo guardado es PENDING_PAYMENT + PENDING, así que
 * el badge muestra Pendiente de pago y el historial conserva Pago rechazado.
 */
export const MOCK_ORDER_DETAIL_REJECTED = {
  order: {
    orderId: 'order-pend-001',
    orderCode: 'ARM-2026-026',
    status: 'PENDING_PAYMENT' as const,
    displayStatus: 'PENDING_PAYMENT' as const,
    totalCents: 5500,
    shippingCents: 0,
    items: [
      {
        sku: 'CAF-SI-250-G',
        name: 'Café San Ignacio 250g',
        quantity: 1,
        priceCents: 5500,
        subtotalCents: 5500,
      },
    ],
    timeline: [
      { status: 'PENDING_PAYMENT', displayStatus: 'RECEIVED', createdAt: '2026-12-10T19:14:27.000Z', timestamp: '2026-12-10T19:14:27.000Z' },
      { status: 'PENDING_PAYMENT', displayStatus: 'PAYMENT_REVIEW', createdAt: '2026-12-10T19:14:27.000Z', timestamp: '2026-12-10T19:14:27.000Z' },
      { status: 'PENDING_PAYMENT', displayStatus: 'PAYMENT_REJECTED', createdAt: '2026-12-10T23:48:35.000Z', timestamp: '2026-12-10T23:48:35.000Z' },
    ],
    shippingAddress: {
      recipientName: 'Juan Pérez',
      street: 'Av. Larco 123',
      city: 'Miraflores',
      department: 'Lima',
    },
    createdAt: '2026-12-10T19:14:27.000Z',
  },
};

export const MOCK_LOT_PROFILE = {
  lotCode: 'LOT-2026-001',
  sku: 'CAF-SI-250-G',
  productName: 'Café San Ignacio 250g',
  variety: 'Caturra',
  origin: 'San Ignacio, Cajamarca',
  altitude: '1800 m.s.n.m.',
  roastDate: '2026-05-15',
  expiryDate: '2026-11-15',
  roastProfile: 'Medio',
  processType: 'Lavado',
  producedBy: 'Armache Café',
};

/**
 * Respuesta fiel al backend REAL de GET /storefront/products (2026-09-24):
 * registros crudos Dynamo — sin `thumbnailUrl`, con PK/SK/GSI y, solo en
 * productos con fotos nuevas, `primaryImageId` + `imageCount`.
 * Sirve para probar el fallback del storefront (mapProductSummary).
 */
export const MOCK_PRODUCTS_RAW = {
  items: [
    {
      productId: 'prod-006',
      slug: 'drip-bag-caja-10',
      name: 'Variedad Pache - Proceso Lavado',
      shortDescription: 'Café filtrado portátil, caja de 10 unidades',
      categoryId: 'nuestro-cafe',
      priceCents: 4500,
      inStock: true,
      featured: true,
      primaryImageId: '15cd090c-ddad-4af5-b132-8a8bd789c231',
      imageCount: 2,
      imageVersion: 17,
      PK: 'PROD#prod-006',
      SK: 'META',
      GSI1PK: 'CAT#nuestro-cafe',
      coffeeAttributes: { origin: 'San Ignacio, Cajamarca', process: 'Lavado', roastLevel: 'Medio' },
    },
    {
      productId: 'prod-005',
      slug: 'miel-de-cafe-250ml',
      name: 'Miel de Café 250ml',
      shortDescription: 'Miel artesanal infusionada con café',
      categoryId: 'derivados',
      priceCents: 3500,
      inStock: true,
      featured: false,
      PK: 'PROD#prod-005',
      SK: 'META',
    },
  ],
  nextCursor: undefined,
};
