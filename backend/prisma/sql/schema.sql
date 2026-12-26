-- Aditya Decor — Standalone MySQL 8.0+ Schema
-- Use this file directly in phpMyAdmin / MySQL Workbench / cPanel if you are not running `prisma db push`.

CREATE DATABASE IF NOT EXISTS `aditya_decor_sales`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `aditya_decor_sales`;

CREATE TABLE IF NOT EXISTS `store_settings` (
  `id` INT NOT NULL DEFAULT 1,
  `storeName` VARCHAR(191) NOT NULL DEFAULT 'Aditya Decor',
  `tagline` VARCHAR(255) NOT NULL DEFAULT 'Architectural Decoration Containers for Homes, Malls & Offices',
  `announcement` TEXT NOT NULL,
  `showAnnouncement` TINYINT(1) NOT NULL DEFAULT 1,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'INR',
  `taxRate` DECIMAL(5,2) NOT NULL DEFAULT 18.00,
  `shippingFee` DECIMAL(12,2) NOT NULL DEFAULT 12000.00,
  `freeShippingThreshold` DECIMAL(12,2) NOT NULL DEFAULT 250000.00,
  `contactEmail` VARCHAR(191) NOT NULL DEFAULT 'hello@adityadecor.in',
  `contactPhone` VARCHAR(40) NOT NULL DEFAULT '+91 98200 44120',
  `address` VARCHAR(255) NOT NULL DEFAULT 'Plot 14, Design District, Gurugram, Haryana 122002',
  `accentColor` VARCHAR(20) NOT NULL DEFAULT '#b8864b',
  `storeStatus` VARCHAR(20) NOT NULL DEFAULT 'open',
  `globalDiscountPercent` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `heroTitle` VARCHAR(255) NOT NULL DEFAULT 'Spaces Reimagined in Architectural Steel.',
  `heroSubtitle` TEXT NOT NULL,
  `footerNote` VARCHAR(255) NOT NULL DEFAULT '© 2026 Aditya Decor. Engineered for timeless spaces.',
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS `categories` (
  `id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `slug` VARCHAR(80) NOT NULL,
  `description` TEXT NOT NULL,
  `image` VARCHAR(500) NOT NULL,
  `discountPercent` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `sortOrder` INT NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `categories_slug_key` (`slug`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `vendors` (
  `id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `contactPerson` VARCHAR(120) NOT NULL,
  `email` VARCHAR(180) NOT NULL,
  `phone` VARCHAR(40) NOT NULL DEFAULT '',
  `city` VARCHAR(80) NOT NULL DEFAULT '',
  `address` TEXT NULL,
  `gstin` VARCHAR(32) NOT NULL DEFAULT '',
  `pan` VARCHAR(20) NOT NULL DEFAULT '',
  `stateName` VARCHAR(80) NOT NULL DEFAULT '',
  `stateCode` VARCHAR(10) NOT NULL DEFAULT '',
  `pincode` VARCHAR(16) NOT NULL DEFAULT '',
  `specialty` VARCHAR(200) NOT NULL DEFAULT '',
  `commissionPercent` DECIMAL(5,2) NOT NULL DEFAULT 12.00,
  `rating` DECIMAL(3,2) NOT NULL DEFAULT 4.80,
  `status` ENUM('ACTIVE','PENDING','PAUSED') NOT NULL DEFAULT 'ACTIVE',
  `totalPayout` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `pendingPayout` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `upiRef` VARCHAR(120) NOT NULL DEFAULT '',
  `joinedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `vendors_email_key` (`email`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(180) NOT NULL,
  `passwordHash` VARCHAR(255) NOT NULL,
  `role` ENUM('ADMIN','MANAGER','SUPERVISOR','TELECALLER','DESIGNER','VENDOR','CUSTOMER') NOT NULL DEFAULT 'CUSTOMER',
  `status` ENUM('ACTIVE','VIP','BLOCKED') NOT NULL DEFAULT 'ACTIVE',
  `phone` VARCHAR(40) NOT NULL DEFAULT '',
  `city` VARCHAR(80) NOT NULL DEFAULT '',
  `address` TEXT NULL,
  `companyName` VARCHAR(150) NOT NULL DEFAULT '',
  `gstin` VARCHAR(32) NOT NULL DEFAULT '',
  `pan` VARCHAR(20) NOT NULL DEFAULT '',
  `stateName` VARCHAR(80) NOT NULL DEFAULT '',
  `stateCode` VARCHAR(10) NOT NULL DEFAULT '',
  `pincode` VARCHAR(16) NOT NULL DEFAULT '',
  `source` VARCHAR(40) NOT NULL DEFAULT 'ONLINE',
  `notes` TEXT NULL,
  `customPermissionsJson` JSON NULL,
  `vendorId` VARCHAR(64) NULL,
  `totalOrders` INT NOT NULL DEFAULT 0,
  `totalSpent` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `accountActivated` TINYINT(1) NOT NULL DEFAULT 1,
  `activatedAt` DATETIME(3) NULL,
  `joinedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_key` (`email`),
  KEY `users_vendorId_idx` (`vendorId`),
  CONSTRAINT `users_vendorId_fkey` FOREIGN KEY (`vendorId`) REFERENCES `vendors` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `products` (
  `id` VARCHAR(64) NOT NULL,
  `sku` VARCHAR(64) NOT NULL,
  `name` VARCHAR(180) NOT NULL,
  `categoryId` VARCHAR(64) NOT NULL,
  `vendorId` VARCHAR(64) NULL,
  `size` VARCHAR(60) NOT NULL,
  `dimensions` VARCHAR(120) NOT NULL DEFAULT '',
  `material` VARCHAR(180) NOT NULL DEFAULT '',
  `mrp` DECIMAL(12,2) NOT NULL,
  `price` DECIMAL(12,2) NOT NULL,
  `costPrice` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `stock` INT NOT NULL DEFAULT 0,
  `lowStockThreshold` INT NOT NULL DEFAULT 2,
  `status` ENUM('ACTIVE','DRAFT','OUT_OF_STOCK') NOT NULL DEFAULT 'ACTIVE',
  `featured` TINYINT(1) NOT NULL DEFAULT 0,
  `badge` VARCHAR(60) NOT NULL DEFAULT '',
  `rating` DECIMAL(3,2) NOT NULL DEFAULT 4.80,
  `reviewsCount` INT NOT NULL DEFAULT 0,
  `leadTime` VARCHAR(80) NOT NULL DEFAULT '14–18 days',
  `warranty` VARCHAR(80) NOT NULL DEFAULT '10 Years Structural',
  `image` TEXT NOT NULL,
  `colorsJson` JSON NOT NULL,
  `addonsJson` JSON NOT NULL,
  `description` TEXT NOT NULL,
  `highlightsJson` JSON NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `products_sku_key` (`sku`),
  KEY `products_categoryId_idx` (`categoryId`),
  KEY `products_vendorId_idx` (`vendorId`),
  KEY `products_status_idx` (`status`),
  CONSTRAINT `products_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `categories` (`id`),
  CONSTRAINT `products_vendorId_fkey` FOREIGN KEY (`vendorId`) REFERENCES `vendors` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `coupons` (
  `id` VARCHAR(64) NOT NULL,
  `code` VARCHAR(48) NOT NULL,
  `description` VARCHAR(255) NOT NULL DEFAULT '',
  `type` ENUM('PERCENT','FIXED') NOT NULL DEFAULT 'PERCENT',
  `value` DECIMAL(12,2) NOT NULL,
  `minOrder` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `maxDiscount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `categoryScope` VARCHAR(64) NOT NULL DEFAULT 'all',
  `usageLimit` INT NOT NULL DEFAULT 0,
  `usedCount` INT NOT NULL DEFAULT 0,
  `expiresAt` DATETIME(3) NULL,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `coupons_code_key` (`code`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `orders` (
  `id` VARCHAR(64) NOT NULL,
  `orderNumber` VARCHAR(40) NOT NULL,
  `userId` VARCHAR(64) NULL,
  `customerName` VARCHAR(120) NOT NULL,
  `customerEmail` VARCHAR(180) NOT NULL,
  `customerPhone` VARCHAR(40) NOT NULL DEFAULT '',
  `customerGstin` VARCHAR(32) NOT NULL DEFAULT '',
  `shippingAddress` TEXT NOT NULL,
  `subtotal` DECIMAL(14,2) NOT NULL,
  `discount` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `couponCode` VARCHAR(48) NOT NULL DEFAULT '',
  `tax` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `shipping` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `total` DECIMAL(14,2) NOT NULL,
  `paymentMethod` VARCHAR(80) NOT NULL DEFAULT 'UPI / Card',
  `paymentStatus` ENUM('PENDING','PARTIAL','PAID','REFUNDED') NOT NULL DEFAULT 'PENDING',
  `status` ENUM('PENDING','CONFIRMED','MANUFACTURING','SHIPPED','DELIVERED','CANCELLED') NOT NULL DEFAULT 'CONFIRMED',
  `orderSource` VARCHAR(40) NOT NULL DEFAULT 'ONLINE',
  `notes` TEXT NOT NULL,
  `courierName` VARCHAR(120) NOT NULL DEFAULT '',
  `trackingNumber` VARCHAR(120) NOT NULL DEFAULT '',
  `trackingUrl` VARCHAR(500) NOT NULL DEFAULT '',
  `estimatedDelivery` VARCHAR(40) NOT NULL DEFAULT '',
  `trackingLocation` VARCHAR(180) NOT NULL DEFAULT '',
  `trackingEventsJson` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `orders_orderNumber_key` (`orderNumber`),
  KEY `orders_userId_idx` (`userId`),
  KEY `orders_status_idx` (`status`),
  CONSTRAINT `orders_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `order_items` (
  `id` VARCHAR(64) NOT NULL,
  `orderId` VARCHAR(64) NOT NULL,
  `productId` VARCHAR(64) NOT NULL,
  `name` VARCHAR(180) NOT NULL,
  `color` VARCHAR(80) NOT NULL DEFAULT 'Standard',
  `addonsJson` JSON NOT NULL,
  `unitPrice` DECIMAL(12,2) NOT NULL,
  `qty` INT NOT NULL,
  PRIMARY KEY (`id`),
  KEY `order_items_orderId_idx` (`orderId`),
  KEY `order_items_productId_idx` (`productId`),
  CONSTRAINT `order_items_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `order_items_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products` (`id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `purchase_orders` (
  `id` VARCHAR(64) NOT NULL,
  `poNumber` VARCHAR(40) NOT NULL,
  `vendorId` VARCHAR(64) NOT NULL,
  `productId` VARCHAR(64) NOT NULL,
  `qty` INT NOT NULL,
  `unitCost` DECIMAL(12,2) NOT NULL,
  `status` ENUM('ORDERED','RECEIVED','CANCELLED') NOT NULL DEFAULT 'ORDERED',
  `expectedDate` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `purchase_orders_poNumber_key` (`poNumber`),
  CONSTRAINT `purchase_orders_vendorId_fkey` FOREIGN KEY (`vendorId`) REFERENCES `vendors` (`id`),
  CONSTRAINT `purchase_orders_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products` (`id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `quotes` (
  `id` VARCHAR(64) NOT NULL,
  `quoteNumber` VARCHAR(40) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(180) NOT NULL,
  `phone` VARCHAR(40) NOT NULL,
  `spaceType` VARCHAR(60) NOT NULL,
  `size` VARCHAR(80) NOT NULL DEFAULT 'Custom',
  `budget` VARCHAR(80) NOT NULL DEFAULT 'TBD',
  `message` TEXT NOT NULL,
  `status` ENUM('NEW','QUOTED','APPROVED','CLOSED') NOT NULL DEFAULT 'NEW',
  `quotedAmount` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `adminNote` TEXT NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `quotes_quoteNumber_key` (`quoteNumber`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `reviews` (
  `id` VARCHAR(64) NOT NULL,
  `productId` VARCHAR(64) NOT NULL,
  `author` VARCHAR(120) NOT NULL,
  `rating` INT NOT NULL,
  `comment` TEXT NOT NULL,
  `status` ENUM('PENDING','APPROVED','HIDDEN') NOT NULL DEFAULT 'PENDING',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `reviews_productId_idx` (`productId`),
  KEY `reviews_status_idx` (`status`),
  CONSTRAINT `reviews_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` VARCHAR(64) NOT NULL,
  `userId` VARCHAR(64) NULL,
  `actor` VARCHAR(120) NOT NULL,
  `action` TEXT NOT NULL,
  `category` VARCHAR(60) NOT NULL DEFAULT 'general',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `audit_logs_createdAt_idx` (`createdAt`),
  CONSTRAINT `audit_logs_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `page_content` (
  `id` VARCHAR(64) NOT NULL DEFAULT 'home',
  `contentJson` JSON NOT NULL,
  `updatedBy` VARCHAR(120) NOT NULL DEFAULT 'System',
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS `promotions` (
  `id` VARCHAR(64) NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `subtitle` VARCHAR(255) NOT NULL DEFAULT '',
  `bannerImage` VARCHAR(500) NOT NULL DEFAULT '',
  `ctaText` VARCHAR(60) NOT NULL DEFAULT 'Shop Offer',
  `ctaLink` VARCHAR(200) NOT NULL DEFAULT '#catalog',
  `discountPercent` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `categoryScope` VARCHAR(64) NOT NULL DEFAULT 'all',
  `couponCode` VARCHAR(48) NOT NULL DEFAULT '',
  `startsAt` DATETIME(3) NULL,
  `endsAt` DATETIME(3) NULL,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `showBanner` TINYINT(1) NOT NULL DEFAULT 1,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS `contact_queries` (
  `id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(180) NOT NULL,
  `phone` VARCHAR(40) NOT NULL DEFAULT '',
  `subject` VARCHAR(160) NOT NULL DEFAULT 'General Inquiry',
  `message` TEXT NOT NULL,
  `status` ENUM('NEW','IN_PROGRESS','RESOLVED') NOT NULL DEFAULT 'NEW',
  `adminNote` TEXT NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `contact_queries_status_idx` (`status`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `vendor_quotes` (
  `id` VARCHAR(64) NOT NULL,
  `quoteNumber` VARCHAR(40) NOT NULL,
  `vendorId` VARCHAR(64) NOT NULL,
  `vendorName` VARCHAR(150) NOT NULL,
  `productId` VARCHAR(64) NULL,
  `productName` VARCHAR(180) NOT NULL,
  `categoryId` VARCHAR(64) NOT NULL DEFAULT 'home',
  `size` VARCHAR(60) NOT NULL DEFAULT '20 ft',
  `image` TEXT NOT NULL,
  `description` TEXT NOT NULL,
  `unitPrice` DECIMAL(12,2) NOT NULL,
  `proposedQty` INT NOT NULL DEFAULT 1,
  `approvedQty` INT NOT NULL DEFAULT 0,
  `notes` TEXT NOT NULL,
  `status` ENUM('PENDING','APPROVED','DENIED') NOT NULL DEFAULT 'PENDING',
  `adminNote` TEXT NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `vendor_quotes_quoteNumber_key` (`quoteNumber`),
  KEY `vendor_quotes_vendorId_idx` (`vendorId`),
  KEY `vendor_quotes_status_idx` (`status`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `role_permissions` (
  `role` VARCHAR(40) NOT NULL,
  `permissionsJson` JSON NOT NULL,
  `updatedBy` VARCHAR(120) NOT NULL DEFAULT 'System',
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`role`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `billing_documents` (
  `id` VARCHAR(64) NOT NULL,
  `docNumber` VARCHAR(60) NOT NULL,
  `docType` VARCHAR(40) NOT NULL DEFAULT 'TAX_INVOICE',
  `linkedOrderId` VARCHAR(64) NULL,
  `linkedOrderNumber` VARCHAR(40) NOT NULL DEFAULT '',
  `docDate` VARCHAR(20) NOT NULL,
  `customerName` VARCHAR(120) NOT NULL,
  `customerGstin` VARCHAR(32) NOT NULL DEFAULT '',
  `dataJson` JSON NOT NULL,
  `total` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `status` VARCHAR(30) NOT NULL DEFAULT 'ISSUED',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `billing_documents_docNumber_key` (`docNumber`),
  KEY `billing_documents_docType_idx` (`docType`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `email_logs` (
  `id` VARCHAR(64) NOT NULL,
  `fromEmail` VARCHAR(180) NOT NULL,
  `toEmail` VARCHAR(180) NOT NULL,
  `ccEmail` VARCHAR(180) NOT NULL DEFAULT '',
  `subject` VARCHAR(255) NOT NULL,
  `body` TEXT NOT NULL,
  `event` VARCHAR(60) NOT NULL DEFAULT 'manual',
  `status` VARCHAR(30) NOT NULL DEFAULT 'LOGGED',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `email_logs_createdAt_idx` (`createdAt`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `otp_tokens` (
  `id` VARCHAR(64) NOT NULL,
  `userId` VARCHAR(64) NOT NULL,
  `email` VARCHAR(180) NOT NULL,
  `purpose` VARCHAR(40) NOT NULL,
  `codeHash` VARCHAR(128) NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `consumedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `otp_tokens_userId_idx` (`userId`),
  KEY `otp_tokens_expiresAt_idx` (`expiresAt`),
  CONSTRAINT `otp_tokens_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;
