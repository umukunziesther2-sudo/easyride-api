const response = (description, schema = { $ref: '#/components/schemas/Error' }) => ({
  description,
  content: { 'application/json': { schema } },
})

const commonErrors = {
  400: response('Invalid request data.'),
  401: response('Sign in is required.'),
  403: response('The signed-in account role does not meet this endpoint’s role requirement. The response includes currentRole and requiredRoles.', { $ref: '#/components/schemas/ForbiddenError' }),
  404: response('The requested record was not found.'),
  409: response('The request conflicts with the current record state.'),
  500: response('The request could not be completed.'),
}

const jsonBody = (schema, example) => ({
  required: true,
  content: { 'application/json': { schema, ...(example ? { example } : {}) } },
})

const protectedByAuth = [{ cookieAuth: [] }, { bearerAuth: [] }]

export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'EasyRide API',
    version: '1.0.0',
    description: [
      'REST API for the EasyRide vehicle rental platform. Data is persisted in PostgreSQL through Prisma.',
      '',
      'Authenticate with `POST /auth/login` or a registration endpoint. The API sets an HttpOnly session cookie and returns a JWT token. In Swagger UI, use the same browser session or click Authorize and paste the returned token to send a Bearer token. Public registration creates a customer account; admin endpoints require a token from an active admin account, and renter endpoints require a renter account. A 403 response includes the current and required roles.',
      '',
      'Bookings may be submitted without an account. When a valid signed-in cookie or Bearer token is present, the booking is associated with that user. Booking cost and vehicle details are calculated from the current server-side listing and site pricing settings.',
      '',
      'Roles: `customer` can manage their own profile and view their own history; `renter` can manage their own vehicles and assigned booking decisions; `admin` can manage platform users, vehicles, bookings, contact submissions, and site configuration.',
    ].join('\n'),
  },
  servers: [{ url: '/api', description: 'Current EasyRide API origin' }],
  tags: [
    { name: 'System', description: 'Service status' },
    { name: 'Authentication', description: 'Customer and renter registration, sessions, and profiles' },
    { name: 'Users', description: 'Admin account management' },
    { name: 'Cars', description: 'Public fleet catalog and protected inventory management' },
    { name: 'Bookings', description: 'Rental requests, booking history, and approval workflows' },
    { name: 'Contact', description: 'Public contact form and protected inbox management' },
    { name: 'Website configuration', description: 'Public website content and admin settings' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['System'], summary: 'Check API health', operationId: 'getHealth',
        responses: { 200: response('API is running.', { $ref: '#/components/schemas/HealthResponse' }), 500: response('Service health check failed.') },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Authentication'], summary: 'Register a customer', operationId: 'registerCustomer',
        description: 'Creates a customer account, sets the session cookie, and returns a JWT token for Swagger Bearer authorization.',
        requestBody: jsonBody({ $ref: '#/components/schemas/RegistrationInput' }, { fullName: 'Jordan Lee', email: 'jordan@example.com', phone: '+250 700 123 456', password: 'secure-password' }),
        responses: { 201: { description: 'Account created and signed in. The body includes a Bearer token.', headers: { 'Set-Cookie': { schema: { type: 'string' }, description: 'HttpOnly EasyRide session cookie.' } }, content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } } }, 400: commonErrors[400], 409: commonErrors[409], 429: commonErrors[429], 500: commonErrors[500] },
      },
    },
    '/auth/register-renter': {
      post: {
        tags: ['Authentication'], summary: 'Register a renter', operationId: 'registerRenter',
        description: 'Creates a renter account, sets the session cookie, and returns a JWT token for Swagger Bearer authorization.',
        requestBody: jsonBody({ $ref: '#/components/schemas/RegistrationInput' }, { fullName: 'Alex Owner', email: 'alex@example.com', phone: '+250 700 555 010', password: 'secure-password' }),
        responses: { 201: { description: 'Renter account created and signed in. The body includes a Bearer token.', headers: { 'Set-Cookie': { schema: { type: 'string' }, description: 'HttpOnly EasyRide session cookie.' } }, content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } } }, 400: commonErrors[400], 409: commonErrors[409], 429: commonErrors[429], 500: commonErrors[500] },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Authentication'], summary: 'Sign in', operationId: 'login',
        requestBody: jsonBody({ $ref: '#/components/schemas/LoginInput' }, { email: 'jordan@example.com', password: 'secure-password' }),
        description: 'Signs in, sets an HttpOnly session cookie, and returns a JWT. Copy `token` from the response, select Authorize, and paste it to use Bearer authentication in Swagger.',
        responses: { 200: { description: 'Signed in. The body includes a Bearer token and an HttpOnly session cookie is set.', headers: { 'Set-Cookie': { schema: { type: 'string' } } }, content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } } }, 400: commonErrors[400], 401: response('Email or password is incorrect.'), 403: response('The account is suspended.'), 429: commonErrors[429], 500: commonErrors[500] },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Authentication'], summary: 'Sign out', operationId: 'logout', security: protectedByAuth,
        description: 'Clears the browser session cookie. Bearer JWTs are stateless, so remove the saved token in Swagger Authorize to sign out of Swagger; it expires after seven days.',
        responses: { 200: response('Session cookie cleared.', { $ref: '#/components/schemas/OkResponse' }), 500: commonErrors[500] },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Authentication'], summary: 'Get the signed-in user', operationId: 'getCurrentUser', security: protectedByAuth,
        responses: { 200: { description: 'Current account.', content: { 'application/json': { schema: { $ref: '#/components/schemas/UserResponse' } } } }, 401: commonErrors[401], 500: commonErrors[500] },
      },
    },
    '/auth/profile': {
      put: {
        tags: ['Authentication'], summary: 'Update the current profile', operationId: 'updateProfile', security: protectedByAuth,
        description: 'Updates the signed-in account. To change a password, provide both `currentPassword` and `newPassword`.',
        requestBody: jsonBody({ $ref: '#/components/schemas/ProfileUpdateInput' }, { fullName: 'Jordan Lee', email: 'jordan@example.com', phone: '+250 700 123 456', preferredPickupLocation: 'Kigali Airport' }),
        responses: { 200: { description: 'Profile updated.', content: { 'application/json': { schema: { $ref: '#/components/schemas/UserResponse' } } } }, 400: commonErrors[400], 401: commonErrors[401], 409: commonErrors[409], 500: commonErrors[500] },
      },
    },
    '/auth/password-reset': {
      post: {
        tags: ['Authentication'], summary: 'Request password reset', operationId: 'requestPasswordReset',
        description: 'Currently returns 503 until a verified email delivery provider is configured. No insecure reset token is issued.',
        requestBody: jsonBody({ type: 'object', properties: { email: { type: 'string', format: 'email' } }, required: ['email'] }, { email: 'jordan@example.com' }),
        responses: { 400: commonErrors[400], 429: response('The password-reset rate limit was exceeded.'), 503: response('Secure password reset is not available until verified email delivery is configured.'), 500: commonErrors[500] },
      },
    },
    '/admin/users': {
      get: {
        tags: ['Users'], summary: 'List accounts', operationId: 'listUsers', security: protectedByAuth,
        description: 'Admin only. Includes each account’s inquiry count.',
        responses: { 200: response('Accounts ordered by join date, newest first.', { $ref: '#/components/schemas/UserListResponse' }), 401: commonErrors[401], 403: commonErrors[403], 500: commonErrors[500] },
      },
      post: {
        tags: ['Users'], summary: 'Create an account', operationId: 'createUser', security: protectedByAuth,
        description: 'Admin only. Supports customer, renter, and admin roles.',
        requestBody: jsonBody({ $ref: '#/components/schemas/ManagedUserCreateInput' }, { fullName: 'Sam Driver', email: 'sam@example.com', phone: '+250 700 222 333', password: 'secure-password', role: 'customer' }),
        responses: { 201: { description: 'Account created.', content: { 'application/json': { schema: { $ref: '#/components/schemas/UserResponse' } } } }, 400: commonErrors[400], 401: commonErrors[401], 403: commonErrors[403], 409: commonErrors[409], 500: commonErrors[500] },
      },
    },
    '/admin/users/{id}': {
      patch: {
        tags: ['Users'], summary: 'Edit an account', operationId: 'updateUser', security: protectedByAuth,
        description: 'Admin only. First call `GET /admin/users` and copy the exact `id` UUID for the account from that response; do not use the example UUID, email, or name. Send only fields to change. At least one field is required. The final active admin cannot be demoted or suspended.',
        parameters: [{ $ref: '#/components/parameters/UserId' }],
        requestBody: jsonBody({ $ref: '#/components/schemas/ManagedUserUpdateInput' }, { fullName: 'Sam Driver', role: 'renter', isActive: true }),
        responses: { 200: { description: 'Account updated.', content: { 'application/json': { schema: { $ref: '#/components/schemas/UserResponse' } } } }, 400: commonErrors[400], 401: commonErrors[401], 403: commonErrors[403], 404: response('No account has the supplied id. Use an id from GET /admin/users.', { $ref: '#/components/schemas/AccountNotFoundError' }), 409: commonErrors[409], 500: commonErrors[500] },
      },
    },
    '/cars': {
      get: {
        tags: ['Cars'], summary: 'List vehicles', operationId: 'listCars',
        description: 'Returns the fleet newest first. `available` is false while a booking for that car is Confirmed; `listedAvailable` retains the admin/renter setting.',
        responses: { 200: response('Fleet inventory.', { $ref: '#/components/schemas/CarListResponse' }), 500: commonErrors[500] },
      },
      post: {
        tags: ['Cars'], summary: 'Add a vehicle', operationId: 'createCar', security: protectedByAuth,
        description: 'Admin or renter. Renters become the owner of their new listing. The `id` is a unique URL-safe identifier.',
        requestBody: jsonBody({ $ref: '#/components/schemas/CarInput' }, { id: 'bmw-m3-2024', name: 'BMW M3', year: 2024, category: 'Luxury', bodyType: 'Sedan', pricePerDay: 220, transmission: 'Automatic', fuelType: 'Petrol', seats: 5, dailyKm: '200 km/day', engine: '3.0L', luggage: '2 bags', available: true, image: 'https://images.example.com/bmw.jpg', gallery: [], description: 'Premium performance sedan.', features: ['Parking sensors'] }),
        responses: { 201: { description: 'Vehicle created.', content: { 'application/json': { schema: { $ref: '#/components/schemas/CarResponse' } } } }, 400: commonErrors[400], 401: commonErrors[401], 403: commonErrors[403], 409: commonErrors[409], 500: commonErrors[500] },
      },
    },
    '/cars/upload': {
      post: {
        tags: ['Cars'], summary: 'Upload a vehicle photo', operationId: 'uploadCarImage', security: protectedByAuth,
        description: 'Admin or renter. Uploads a base64 PNG, JPEG, WebP, or AVIF image to Cloudinary. Images must be smaller than 4 MB.',
        requestBody: jsonBody({ type: 'object', required: ['image'], properties: { image: { type: 'string', description: 'Image data URL.' } } }, { image: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ...' }),
        responses: { 201: response('Image uploaded.', { $ref: '#/components/schemas/ImageUploadResponse' }), 400: commonErrors[400], 401: commonErrors[401], 403: commonErrors[403], 502: response('Cloudinary upload failed.'), 503: response('Cloudinary is not configured.'), 500: commonErrors[500] },
      },
    },
    '/cars/{id}': {
      get: {
        tags: ['Cars'], summary: 'Get a vehicle', operationId: 'getCar', parameters: [{ $ref: '#/components/parameters/CarId' }],
        responses: { 200: { description: 'Vehicle details.', content: { 'application/json': { schema: { $ref: '#/components/schemas/CarResponse' } } } }, 404: commonErrors[404], 500: commonErrors[500] },
      },
      put: {
        tags: ['Cars'], summary: 'Replace vehicle details', operationId: 'updateCar', security: protectedByAuth, parameters: [{ $ref: '#/components/parameters/CarId' }],
        description: 'Admin or the renter who owns the listing. Provide the complete vehicle input.',
        requestBody: jsonBody({ $ref: '#/components/schemas/CarInput' }),
        responses: { 200: { description: 'Vehicle updated.', content: { 'application/json': { schema: { $ref: '#/components/schemas/CarResponse' } } } }, 400: commonErrors[400], 401: commonErrors[401], 403: commonErrors[403], 404: commonErrors[404], 500: commonErrors[500] },
      },
      delete: {
        tags: ['Cars'], summary: 'Delete a vehicle', operationId: 'deleteCar', security: protectedByAuth, parameters: [{ $ref: '#/components/parameters/CarId' }],
        description: 'Admin or the renter who owns the listing.',
        responses: { 200: { description: 'Vehicle deleted.', content: { 'application/json': { schema: { $ref: '#/components/schemas/OkResponse' } } } }, 401: commonErrors[401], 403: commonErrors[403], 404: commonErrors[404], 500: commonErrors[500] },
      },
    },
    '/bookings': {
      post: {
        tags: ['Bookings'], summary: 'Submit a booking request', operationId: 'createBooking',
        description: 'Public endpoint. If signed in, the request is linked to the current user. The server loads current vehicle and site pricing, calculates the estimate, and rejects unavailable or actively rented vehicles.',
        requestBody: jsonBody({ $ref: '#/components/schemas/BookingCreateInput' }, { customerName: 'Jordan Lee', customerEmail: 'jordan@example.com', customerPhone: '+250 700 123 456', carId: 'bmw-m3-2024', location: 'Kigali Airport', pickupDate: '2026-12-20', pickupTime: '09:00', durationDays: 3, notes: 'Flight arrives at 08:30.' }),
        responses: { 201: { description: 'Booking request saved with Pending status.', content: { 'application/json': { schema: { $ref: '#/components/schemas/BookingResponse' } } } }, 400: commonErrors[400], 404: commonErrors[404], 409: commonErrors[409], 500: commonErrors[500] },
      },
      get: {
        tags: ['Bookings'], summary: 'List requests for admin or renter', operationId: 'listBookings', security: protectedByAuth,
        description: 'Admin sees all bookings. Renter sees bookings assigned to their listed cars.',
        responses: { 200: response('Booking list.', { $ref: '#/components/schemas/BookingListResponse' }), 401: commonErrors[401], 403: commonErrors[403], 500: commonErrors[500] },
      },
      patch: {
        tags: ['Bookings'], summary: 'Update a booking', operationId: 'updateBooking', security: protectedByAuth,
        description: 'Admin can change status and internal note. Renter can only confirm or cancel a pending booking for their car. Confirming prevents other active bookings for that vehicle.',
        requestBody: jsonBody({ $ref: '#/components/schemas/BookingUpdateInput' }, { id: 'booking_00000000-0000-4000-8000-000000000001', status: 'Confirmed' }),
        responses: { 200: { description: 'Booking updated.', content: { 'application/json': { schema: { $ref: '#/components/schemas/BookingResponse' } } } }, ...commonErrors },
      },
      delete: {
        tags: ['Bookings'], summary: 'Delete a booking', operationId: 'deleteBooking', security: protectedByAuth,
        parameters: [{ name: 'id', in: 'query', required: true, schema: { type: 'string', example: 'booking_00000000-0000-4000-8000-000000000001' } }],
        description: 'Admin only. The id may be the serialized `booking_<uuid>` value.',
        responses: { 200: { description: 'Booking deleted.', content: { 'application/json': { schema: { $ref: '#/components/schemas/OkResponse' } } } }, 400: commonErrors[400], 401: commonErrors[401], 403: commonErrors[403], 500: commonErrors[500] },
      },
    },
    '/bookings/mine': {
      get: {
        tags: ['Bookings'], summary: 'List current user booking history', operationId: 'listMyBookings', security: protectedByAuth,
        responses: { 200: response('The signed-in user’s booking requests, newest first.', { $ref: '#/components/schemas/BookingListResponse' }), 401: commonErrors[401], 500: commonErrors[500] },
      },
    },
    '/contact': {
      post: {
        tags: ['Contact'], summary: 'Submit a contact message', operationId: 'createContactMessage',
        description: 'Public endpoint; associates the message with the current account when a valid session is present.',
        requestBody: jsonBody({ $ref: '#/components/schemas/ContactCreateInput' }, { customerName: 'Jordan Lee', customerEmail: 'jordan@example.com', customerPhone: '+250 700 123 456', message: 'Please tell me about your rental options.' }),
        responses: { 201: { description: 'Contact message saved.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ContactResponse' } } } }, 400: commonErrors[400], 500: commonErrors[500] },
      },
      get: {
        tags: ['Contact'], summary: 'List all contact messages', operationId: 'listContactMessages', security: protectedByAuth,
        description: 'Admin only.',
        responses: { 200: response('Contact submissions, newest first.', { $ref: '#/components/schemas/ContactListResponse' }), 401: commonErrors[401], 403: commonErrors[403], 500: commonErrors[500] },
      },
    },
    '/contact/mine': {
      get: {
        tags: ['Contact'], summary: 'List current user contact history', operationId: 'listMyContactMessages', security: protectedByAuth,
        responses: { 200: response('The signed-in user’s contact submissions.', { $ref: '#/components/schemas/ContactListResponse' }), 401: commonErrors[401], 500: commonErrors[500] },
      },
    },
    '/contact/{id}': {
      patch: {
        tags: ['Contact'], summary: 'Update a contact message', operationId: 'updateContactMessage', security: protectedByAuth,
        parameters: [{ $ref: '#/components/parameters/ContactId' }],
        description: 'Admin only. The id may be the serialized `contact_<uuid>` value. Updates status and/or internal note.',
        requestBody: jsonBody({ $ref: '#/components/schemas/ContactUpdateInput' }, { status: 'Pending', internalNote: 'Follow up tomorrow.' }),
        responses: { 200: { description: 'Contact message updated.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ContactResponse' } } } }, 400: commonErrors[400], 401: commonErrors[401], 403: commonErrors[403], 404: commonErrors[404], 500: commonErrors[500] },
      },
      delete: {
        tags: ['Contact'], summary: 'Delete a contact message', operationId: 'deleteContactMessage', security: protectedByAuth,
        parameters: [{ $ref: '#/components/parameters/ContactId' }],
        description: 'Admin only.',
        responses: { 200: { description: 'Contact message deleted.', content: { 'application/json': { schema: { $ref: '#/components/schemas/OkResponse' } } } }, 400: commonErrors[400], 401: commonErrors[401], 403: commonErrors[403], 404: commonErrors[404], 500: commonErrors[500] },
      },
    },
    '/site-config': {
      get: {
        tags: ['Website configuration'], summary: 'Get public website content and settings', operationId: 'getSiteConfiguration',
        responses: { 200: { description: 'Site content and pricing settings.', content: { 'application/json': { schema: { $ref: '#/components/schemas/SiteConfiguration' } } } }, 500: commonErrors[500] },
      },
      put: {
        tags: ['Website configuration'], summary: 'Update website content and settings', operationId: 'updateSiteConfiguration', security: protectedByAuth,
        description: 'Admin only. Partial `content` and `settings` objects are merged with the saved configuration. Allowed currencies are ZAR, USD, RWF, EUR, GBP; pricing unit is day or trip.',
        requestBody: jsonBody({ $ref: '#/components/schemas/SiteConfigurationUpdateInput' }, { content: { heroHeadline: 'Your next drive starts here.' }, settings: { currency: 'ZAR', pricingUnit: 'day', inquiryNotifications: true } }),
        responses: { 200: { description: 'Configuration saved.', content: { 'application/json': { schema: { $ref: '#/components/schemas/SiteConfiguration' } } } }, 400: commonErrors[400], 401: commonErrors[401], 403: commonErrors[403], 500: commonErrors[500] },
      },
    },
  },
  components: {
    securitySchemes: {
      cookieAuth: { type: 'apiKey', in: 'cookie', name: process.env.AUTH_COOKIE_NAME || 'easyride_session', description: 'HttpOnly session cookie set by login or registration.' },
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Sign in or register, copy the `token` value from the response, then paste it here. Do not include the word Bearer.' },
    },
    parameters: {
      UserId: { name: 'id', in: 'path', required: true, description: 'Copy the exact id UUID from GET /admin/users. Email addresses, names, and sample IDs will not work.', schema: { type: 'string', format: 'uuid' } },
      CarId: { name: 'id', in: 'path', required: true, schema: { type: 'string', example: 'bmw-m3-2024' } },
      ContactId: { name: 'id', in: 'path', required: true, schema: { type: 'string', example: 'contact_00000000-0000-4000-8000-000000000001' } },
    },
    schemas: {
      Error: { type: 'object', required: ['error', 'message'], example: { error: 'Enter a valid email address.', message: 'Enter a valid email address.' }, properties: { error: { type: 'string', example: 'Enter a valid email address.' }, message: { type: 'string', example: 'Enter a valid email address.' } } },
      AccountNotFoundError: { type: 'object', required: ['error', 'message', 'code', 'hint'], example: { error: 'No account exists with this ID. Get the current account IDs from GET /api/admin/users and retry with the matching id.', message: 'No account exists with this ID. Get the current account IDs from GET /api/admin/users and retry with the matching id.', code: 'ACCOUNT_NOT_FOUND', hint: 'Copy the id field from the account you want to edit. Names, email addresses, and sample UUIDs are not valid account IDs.' }, properties: { error: { type: 'string' }, message: { type: 'string' }, code: { type: 'string', enum: ['ACCOUNT_NOT_FOUND'] }, hint: { type: 'string' } } },
      ForbiddenError: { type: 'object', required: ['error', 'message', 'code', 'currentRole', 'requiredRoles'], example: { error: 'This action requires an admin account. Your account role is customer.', message: 'This action requires an admin account. Your account role is customer.', code: 'ROLE_REQUIRED', currentRole: 'customer', requiredRoles: ['admin'] }, properties: { error: { type: 'string' }, message: { type: 'string' }, code: { type: 'string', enum: ['ROLE_REQUIRED'] }, currentRole: { type: 'string', enum: ['customer', 'renter', 'admin', 'unknown'] }, requiredRoles: { type: 'array', items: { type: 'string', enum: ['customer', 'renter', 'admin'] } } } },
      HealthResponse: { type: 'object', example: { status: 'ok' }, properties: { status: { type: 'string', example: 'ok' } } },
      OkResponse: { type: 'object', example: { ok: true }, properties: { ok: { type: 'boolean', example: true } } },
      ImageUploadResponse: { type: 'object', example: { url: 'https://res.cloudinary.com/easyride/image/upload/car.jpg' }, properties: { url: { type: 'string', format: 'uri' } } },
      User: { type: 'object', example: { id: '00000000-0000-4000-8000-000000000001', fullName: 'Jordan Lee', email: 'jordan@example.com', phone: '+250 700 123 456', preferredPickupLocation: 'Kigali Airport', role: 'customer', isActive: true, createdAt: '2026-12-17T09:00:00.000Z' }, properties: { id: { type: 'string', format: 'uuid' }, fullName: { type: 'string' }, email: { type: 'string', format: 'email' }, phone: { type: 'string' }, preferredPickupLocation: { type: 'string' }, role: { type: 'string', enum: ['customer', 'renter', 'admin'] }, isActive: { type: 'boolean' }, createdAt: { type: 'string', format: 'date-time' } } },
      UserResponse: { type: 'object', example: { user: { id: '00000000-0000-4000-8000-000000000001', fullName: 'Jordan Lee', email: 'jordan@example.com', phone: '+250 700 123 456', preferredPickupLocation: '', role: 'customer', isActive: true, createdAt: '2026-12-17T09:00:00.000Z' } }, properties: { user: { $ref: '#/components/schemas/User' } } },
      AuthResponse: { type: 'object', required: ['message', 'token', 'user'], example: { message: 'Signed in successfully.', token: 'eyJhbGciOiJIUzI1NiJ9.example.signature', user: { id: '00000000-0000-4000-8000-000000000001', fullName: 'Jordan Lee', email: 'jordan@example.com', role: 'customer' } }, properties: { message: { type: 'string' }, token: { type: 'string', description: 'Seven-day JWT. Paste this value into Swagger Authorize.' }, user: { $ref: '#/components/schemas/User' } } },
      ManagedUser: { allOf: [{ $ref: '#/components/schemas/User' }, { type: 'object', properties: { totalInquiries: { type: 'integer' } } }] },
      UserListResponse: { type: 'object', properties: { users: { type: 'array', items: { $ref: '#/components/schemas/ManagedUser' } } } },
      RegistrationInput: { type: 'object', required: ['fullName', 'email', 'password'], properties: { fullName: { type: 'string', minLength: 2, maxLength: 120 }, email: { type: 'string', format: 'email', maxLength: 254 }, phone: { type: 'string', maxLength: 40 }, password: { type: 'string', minLength: 8, maxLength: 72, format: 'password' } } },
      LoginInput: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', format: 'email' }, password: { type: 'string', format: 'password' } } },
      ProfileUpdateInput: { type: 'object', required: ['fullName', 'email'], properties: { fullName: { type: 'string', minLength: 2, maxLength: 120 }, email: { type: 'string', format: 'email' }, phone: { type: 'string', maxLength: 40 }, preferredPickupLocation: { type: 'string', maxLength: 240 }, currentPassword: { type: 'string', format: 'password' }, newPassword: { type: 'string', minLength: 8, maxLength: 72, format: 'password' } } },
      ManagedUserCreateInput: { allOf: [{ $ref: '#/components/schemas/RegistrationInput' }, { type: 'object', required: ['role'], properties: { role: { type: 'string', enum: ['customer', 'renter', 'admin'] } } }] },
      ManagedUserUpdateInput: { type: 'object', minProperties: 1, properties: { fullName: { type: 'string', minLength: 2, maxLength: 120 }, email: { type: 'string', format: 'email' }, phone: { type: 'string', maxLength: 40 }, preferredPickupLocation: { type: 'string', maxLength: 240 }, password: { type: 'string', minLength: 8, maxLength: 72, format: 'password' }, role: { type: 'string', enum: ['customer', 'renter', 'admin'] }, isActive: { type: 'boolean' } } },
      Car: { type: 'object', example: { id: 'bmw-m3-2024', name: 'BMW M3', year: 2024, category: 'Luxury', bodyType: 'Sedan', pricePerDay: 220, transmission: 'Automatic', fuelType: 'Petrol', seats: 5, available: true, listedAvailable: true, rented: false, image: 'https://images.example.com/bmw.jpg', gallery: [], description: 'Premium performance sedan.', features: ['Parking sensors'] }, properties: { id: { type: 'string' }, name: { type: 'string' }, year: { type: 'integer' }, category: { type: 'string' }, bodyType: { type: 'string' }, pricePerDay: { type: 'number' }, transmission: { type: 'string' }, fuelType: { type: 'string' }, seats: { type: 'integer' }, dailyKm: { type: 'string' }, engine: { type: 'string' }, luggage: { type: 'string' }, available: { type: 'boolean' }, listedAvailable: { type: 'boolean' }, rented: { type: 'boolean' }, ownerId: { type: 'string', nullable: true }, ownerName: { type: 'string' }, image: { type: 'string' }, gallery: { type: 'array', items: { type: 'string' } }, description: { type: 'string' }, features: { type: 'array', items: { type: 'string' } }, listedAt: { type: 'string', format: 'date-time' }, createdAt: { type: 'string', format: 'date-time' }, updatedAt: { type: 'string', format: 'date-time' } } },
      CarInput: { type: 'object', required: ['id', 'name', 'year', 'category', 'bodyType', 'pricePerDay', 'transmission', 'fuelType', 'seats', 'image'], properties: { id: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]{1,119}$' }, name: { type: 'string', minLength: 2, maxLength: 180 }, year: { type: 'integer', minimum: 1990 }, category: { type: 'string', maxLength: 80 }, bodyType: { type: 'string', maxLength: 80 }, pricePerDay: { type: 'number', minimum: 1, maximum: 1000000000 }, transmission: { type: 'string' }, fuelType: { type: 'string' }, seats: { type: 'integer', minimum: 1, maximum: 12 }, dailyKm: { type: 'string' }, engine: { type: 'string' }, luggage: { type: 'string' }, available: { type: 'boolean' }, image: { type: 'string', maxLength: 5000 }, gallery: { type: 'array', items: { type: 'string' } }, description: { type: 'string', maxLength: 12000 }, features: { type: 'array', items: { type: 'string' } } } },
      CarResponse: { type: 'object', properties: { car: { $ref: '#/components/schemas/Car' } } },
      CarListResponse: { type: 'object', properties: { cars: { type: 'array', items: { $ref: '#/components/schemas/Car' } } } },
      BookingCreateInput: { type: 'object', required: ['customerName', 'customerEmail', 'carId', 'location', 'durationDays'], properties: { customerName: { type: 'string', minLength: 2, maxLength: 120 }, customerEmail: { type: 'string', format: 'email' }, customerPhone: { type: 'string', maxLength: 40 }, carId: { type: 'string', maxLength: 120 }, location: { type: 'string', minLength: 1, maxLength: 240 }, pickupDate: { type: 'string', example: '2026-12-20' }, pickupTime: { type: 'string', example: '09:00' }, durationDays: { type: 'integer', minimum: 1, maximum: 365 }, notes: { type: 'string', maxLength: 5000 } } },
      Booking: { type: 'object', example: { id: 'booking_00000000-0000-4000-8000-000000000001', userId: '00000000-0000-4000-8000-000000000001', carOwnerId: null, customerName: 'Jordan Lee', customerEmail: 'jordan@example.com', customerPhone: '+250 700 123 456', carId: 'bmw-m3-2024', carName: 'BMW M3', carYear: 2024, carImage: 'https://images.example.com/bmw.jpg', dailyRate: 220, currency: 'ZAR', pricingUnit: 'day', estimatedCost: 660, location: 'Kigali Airport', pickupDate: '2026-12-20', pickupTime: '09:00', durationDays: 3, notes: '', internalNote: '', status: 'Pending', submittedAt: '2026-12-17T09:00:00.000Z', updatedAt: '2026-12-17T09:00:00.000Z' }, properties: { id: { type: 'string', example: 'booking_00000000-0000-4000-8000-000000000001' }, userId: { type: 'string', nullable: true }, carOwnerId: { type: 'string', nullable: true }, customerName: { type: 'string' }, customerEmail: { type: 'string', format: 'email' }, customerPhone: { type: 'string' }, carId: { type: 'string' }, carName: { type: 'string' }, carYear: { type: 'integer', nullable: true }, carImage: { type: 'string' }, dailyRate: { type: 'number' }, currency: { type: 'string' }, pricingUnit: { type: 'string', enum: ['day', 'trip'] }, estimatedCost: { type: 'number' }, location: { type: 'string' }, pickupDate: { type: 'string' }, pickupTime: { type: 'string' }, durationDays: { type: 'integer' }, notes: { type: 'string' }, internalNote: { type: 'string' }, status: { type: 'string', enum: ['Pending', 'Confirmed', 'Completed', 'Cancelled'] }, submittedAt: { type: 'string', format: 'date-time' }, updatedAt: { type: 'string', format: 'date-time' } } },
      BookingResponse: { type: 'object', properties: { booking: { $ref: '#/components/schemas/Booking' } } },
      BookingListResponse: { type: 'object', properties: { bookings: { type: 'array', items: { $ref: '#/components/schemas/Booking' } } } },
      BookingUpdateInput: { type: 'object', required: ['id'], minProperties: 2, properties: { id: { type: 'string', example: 'booking_00000000-0000-4000-8000-000000000001' }, status: { type: 'string', enum: ['Pending', 'Confirmed', 'Completed', 'Cancelled'] }, internalNote: { type: 'string', maxLength: 5000 } } },
      ContactCreateInput: { type: 'object', required: ['customerName', 'customerEmail', 'message'], properties: { customerName: { type: 'string', minLength: 2, maxLength: 120 }, customerEmail: { type: 'string', format: 'email' }, customerPhone: { type: 'string', maxLength: 40 }, message: { type: 'string', minLength: 2, maxLength: 12000 } } },
      ContactSubmission: { type: 'object', example: { id: 'contact_00000000-0000-4000-8000-000000000001', type: 'contact', userId: null, customerName: 'Jordan Lee', customerEmail: 'jordan@example.com', customerPhone: '+250 700 123 456', carName: 'Contact message', carImage: '', carId: '', location: '', estimatedCost: 0, currency: 'ZAR', pickupDate: '', pickupTime: '', durationDays: 0, notes: 'Please tell me about your rental options.', internalNote: '', status: 'Pending', submittedAt: '2026-12-17T09:00:00.000Z', updatedAt: '2026-12-17T09:00:00.000Z' }, properties: { id: { type: 'string' }, type: { type: 'string', example: 'contact' }, userId: { type: 'string', nullable: true }, customerName: { type: 'string' }, customerEmail: { type: 'string', format: 'email' }, customerPhone: { type: 'string' }, carName: { type: 'string' }, carImage: { type: 'string' }, carId: { type: 'string' }, location: { type: 'string' }, estimatedCost: { type: 'number' }, currency: { type: 'string' }, pickupDate: { type: 'string' }, pickupTime: { type: 'string' }, durationDays: { type: 'integer' }, notes: { type: 'string' }, internalNote: { type: 'string' }, status: { type: 'string', enum: ['Pending', 'Confirmed', 'Completed', 'Cancelled'] }, submittedAt: { type: 'string', format: 'date-time' }, updatedAt: { type: 'string', format: 'date-time' } } },
      ContactResponse: { type: 'object', properties: { submission: { $ref: '#/components/schemas/ContactSubmission' } } },
      ContactListResponse: { type: 'object', properties: { submissions: { type: 'array', items: { $ref: '#/components/schemas/ContactSubmission' } } } },
      ContactUpdateInput: { type: 'object', minProperties: 1, properties: { status: { type: 'string', enum: ['Pending', 'Confirmed', 'Completed', 'Cancelled'] }, internalNote: { type: 'string', maxLength: 5000 } } },
      SiteConfiguration: { type: 'object', example: { content: { heroHeadline: 'Get behind the wheel of extraordinary.', heroSubtext: 'Discover exceptional vehicles and enjoy a premium driving experience.', aboutHeadline: 'Choose your car and get behind the wheel.', aboutText: 'Our collection is ready for the moment.', aboutHighlights: 'Premium vehicles\\nFlexible pickup\\nPersonal service', phone: '', whatsapp: '', email: '', address: '', businessHours: '' }, settings: { currency: 'ZAR', pricingUnit: 'day', inquiryNotifications: true } }, properties: { content: { type: 'object', additionalProperties: { type: 'string' }, properties: { heroHeadline: { type: 'string' }, heroSubtext: { type: 'string' }, aboutHeadline: { type: 'string' }, aboutText: { type: 'string' }, aboutHighlights: { type: 'string' }, phone: { type: 'string' }, whatsapp: { type: 'string' }, email: { type: 'string' }, address: { type: 'string' }, businessHours: { type: 'string' } } }, settings: { type: 'object', properties: { currency: { type: 'string', enum: ['ZAR', 'USD', 'RWF', 'EUR', 'GBP'] }, pricingUnit: { type: 'string', enum: ['day', 'trip'] }, inquiryNotifications: { type: 'boolean' } } } } },
      SiteConfigurationUpdateInput: { type: 'object', properties: { content: { type: 'object', additionalProperties: { type: 'string' } }, settings: { type: 'object', properties: { currency: { type: 'string' }, pricingUnit: { type: 'string' }, inquiryNotifications: { type: 'boolean' } } } } },
    },
  },
}

const responseSchemaNames = [
  'HealthResponse', 'OkResponse', 'ImageUploadResponse', 'UserResponse', 'UserListResponse',
  'AuthResponse', 'CarResponse', 'CarListResponse', 'BookingResponse', 'BookingListResponse',
  'ContactResponse', 'ContactListResponse', 'SiteConfiguration',
]
for (const name of responseSchemaNames) {
  const schema = openApiDocument.components.schemas[name]
  schema.properties ||= {}
  schema.properties.message ||= { type: 'string', description: 'Human-readable result of the request.' }
  if (schema.example && typeof schema.example === 'object' && !Array.isArray(schema.example)) {
    schema.example.message ||= 'Request completed successfully.'
  }
}

export default openApiDocument
