/*M!999999\- enable the sandbox mode */ 
-- MariaDB dump 10.19  Distrib 10.11.20-MariaDB, for Win64 (AMD64)
--
-- Host: localhost    Database: agrosathi_db
-- ------------------------------------------------------
-- Server version	10.11.20-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `agrosathi_db`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `agrosathi_db` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */;

USE `agrosathi_db`;

--
-- Table structure for table `agriculture_articles`
--

DROP TABLE IF EXISTS `agriculture_articles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `agriculture_articles` (
  `article_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `category_id` int(10) unsigned NOT NULL,
  `author_id` int(11) DEFAULT NULL,
  `title` varchar(200) NOT NULL,
  `slug` varchar(220) NOT NULL,
  `summary` varchar(400) DEFAULT NULL,
  `content` text NOT NULL,
  `content_type` enum('sample_info','farming_guide','official_announcement') NOT NULL DEFAULT 'sample_info',
  `is_verified_official` tinyint(1) NOT NULL DEFAULT 0,
  `source_name` varchar(180) DEFAULT NULL,
  `source_url` varchar(255) DEFAULT NULL,
  `status` enum('draft','published','archived') NOT NULL DEFAULT 'published',
  `published_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`article_id`),
  UNIQUE KEY `uq_agri_articles_slug` (`slug`),
  KEY `idx_agri_articles_category` (`category_id`),
  KEY `idx_agri_articles_author` (`author_id`),
  KEY `idx_agri_articles_type_status` (`content_type`,`status`),
  KEY `idx_agri_articles_verified` (`is_verified_official`),
  KEY `idx_agri_articles_published` (`published_at`),
  FULLTEXT KEY `ft_agri_articles_search` (`title`,`summary`,`content`),
  CONSTRAINT `fk_agri_articles_author` FOREIGN KEY (`author_id`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_agri_articles_category` FOREIGN KEY (`category_id`) REFERENCES `agriculture_categories` (`category_id`) ON UPDATE CASCADE,
  CONSTRAINT `chk_agri_official_verified` CHECK (`is_verified_official` = 0 or `content_type` = 'official_announcement')
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `agriculture_articles`
--

LOCK TABLES `agriculture_articles` WRITE;
/*!40000 ALTER TABLE `agriculture_articles` DISABLE KEYS */;
INSERT INTO `agriculture_articles` VALUES
(1,1,NULL,'Sample Guide: Preparing Soil for Monsoon Rice (Paddy)','sample-guide-soil-prep-monsoon-rice','Sample educational content on puddling, organic compost, and water retention before transplanting rice seedlings.','NOTICE: This is sample educational content for demonstration purposes, not an official government circular. Before transplanting 20-25 day old rice seedlings in Nepal, farmers typically incorporate well-decomposed farmyard manure or compost into the field, plow twice, and level the soil after puddling to maintain uniform shallow standing water. Always check soil pH (ideal 5.5 to 7.0) and follow advice from your local Krishi Gyan Kendra.','sample_info',0,'AgroSathi Sample Knowledge Base',NULL,'published','2026-12-19 09:37:39','2026-12-19 03:52:39','2026-12-19 03:52:39'),
(2,7,NULL,'Sample Guide: Understanding Soil Moisture and pH Sensor Readings','sample-guide-soil-moisture-ph-sensors','How farmers can interpret basic IoT sensor readings for irrigation and soil correction.','NOTICE: This is sample educational content for demonstration purposes. Soil moisture percentages indicate available water in the root zone: below 30% generally signals dry soil for most vegetables, 45%-70% is suitable for active growth, and above 85% may cause waterlogging except in paddy fields. Most crops grow best at soil pH between 5.5 and 7.0. Verify readings with periodic manual soil testing.','farming_guide',0,'AgroSathi Sample Knowledge Base',NULL,'published','2026-12-19 09:37:39','2026-12-19 03:52:39','2026-12-19 03:52:39'),
(3,6,NULL,'Sample Notice: Official Government Announcements Placeholder','sample-notice-official-announcements-placeholder','Explains how verified government notices are distinguished from sample AgroSathi content.','NOTICE: This entry is SAMPLE INFORMATION (NOT an official government announcement). When AgroSathi administrators publish real announcements from the Ministry of Agriculture and Livestock Development (MoALD) or local Krishi Gyan Kendra, those records are marked with content_type = \"official_announcement\", is_verified_official = 1, and include the official source name and URL.','sample_info',0,'AgroSathi Demo Notice',NULL,'published','2026-12-19 09:37:39','2026-12-19 03:52:39','2026-12-19 03:52:39'),
(4,3,NULL,'Sample Guide: Drip Irrigation Water Saving Practices','sample-guide-drip-irrigation','Sample tips on reducing water waste and improving yields in tomato and vegetable farming.','NOTICE: This is sample educational content for demonstration purposes. Drip irrigation delivers water directly to the plant root zone, reducing evaporation loss and keeping foliage drier, which helps minimize fungal leaf diseases. Watering early in the morning is generally recommended. Flush drip lines periodically to avoid clogging from sediment.','farming_guide',0,'AgroSathi Sample Knowledge Base',NULL,'published','2026-12-19 09:37:40','2026-12-19 03:52:40','2026-12-19 03:52:40'),
(5,5,NULL,'Sample Guide: Post-Harvest Grading and Storage for Grains','sample-guide-post-harvest-grain-storage','Simple storage precautions to reduce moisture damage and pest loss after harvest.','NOTICE: This is sample educational content for demonstration purposes. Dry harvested rice, wheat, or maize thoroughly before bagging so moisture remains low. Store sacks on raised wooden pallets away from damp walls and inspect periodically for insects or fungal odors. Clean storage rooms before bringing in a new harvest.','farming_guide',0,'AgroSathi Sample Knowledge Base',NULL,'published','2026-12-19 09:37:40','2026-12-19 03:52:40','2026-12-19 03:52:40');
/*!40000 ALTER TABLE `agriculture_articles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `agriculture_categories`
--

DROP TABLE IF EXISTS `agriculture_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `agriculture_categories` (
  `category_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(120) NOT NULL,
  `name_ne` varchar(120) DEFAULT NULL,
  `slug` varchar(140) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`category_id`),
  UNIQUE KEY `uq_agri_categories_name` (`name`),
  UNIQUE KEY `uq_agri_categories_slug` (`slug`),
  KEY `idx_agri_categories_active` (`is_active`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `agriculture_categories`
--

LOCK TABLES `agriculture_categories` WRITE;
/*!40000 ALTER TABLE `agriculture_categories` DISABLE KEYS */;
INSERT INTO `agriculture_categories` VALUES
(1,'Crop Farming','बाली खेती','crop-farming','Practical guides for cereal, vegetable, and seasonal crop production in Nepal.',1,'2026-12-19 03:52:39','2026-12-19 03:52:39'),
(2,'Soil & Fertilizer','माटो र मल','soil-fertilizer','Soil health, pH management, composting, and balanced fertilization practices.',1,'2026-12-19 03:52:39','2026-12-19 03:52:39'),
(3,'Irrigation & Water','सिंचाइ र पानी','irrigation-water','Efficient irrigation scheduling, drip systems, and rainwater harvesting.',1,'2026-12-19 03:52:39','2026-12-19 03:52:39'),
(4,'Pest & Disease Management','कीरा र रोग व्यवस्थापन','pest-disease-management','Integrated pest management (IPM) and organic disease prevention tips.',1,'2026-12-19 03:52:39','2026-12-19 03:52:39'),
(5,'Market & Storage','बजार र भण्डारण','market-storage','Post-harvest handling, grading, cold storage, and fair pricing tips.',1,'2026-12-19 03:52:39','2026-12-19 03:52:39'),
(6,'Government Announcements','सरकारी सूचनाहरू','government-announcements','Verified official notices published only by AgroSathi administrators.',1,'2026-12-19 03:52:39','2026-12-19 03:52:39'),
(7,'Smart Farming & IoT','स्मार्ट खेती र आईओटी','smart-farming-iot','Using soil moisture, temperature, humidity, and pH sensors on the farm.',1,'2026-12-19 03:52:39','2026-12-19 03:52:39');
/*!40000 ALTER TABLE `agriculture_categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `audit_logs`
--

DROP TABLE IF EXISTS `audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_logs` (
  `audit_id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(11) DEFAULT NULL,
  `action` varchar(100) NOT NULL,
  `entity_type` varchar(60) DEFAULT NULL,
  `entity_id` bigint(20) DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `details` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (`details` is null or json_valid(`details`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`audit_id`),
  KEY `idx_audit_logs_user` (`user_id`),
  KEY `idx_audit_logs_action` (`action`),
  KEY `idx_audit_logs_entity` (`entity_type`,`entity_id`),
  KEY `idx_audit_logs_created` (`created_at`),
  CONSTRAINT `fk_audit_logs_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=22 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `audit_logs`
--

LOCK TABLES `audit_logs` WRITE;
/*!40000 ALTER TABLE `audit_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `audit_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `crop_categories`
--

DROP TABLE IF EXISTS `crop_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `crop_categories` (
  `crop_category_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`crop_category_id`),
  UNIQUE KEY `uq_crop_categories_name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `crop_categories`
--

LOCK TABLES `crop_categories` WRITE;
/*!40000 ALTER TABLE `crop_categories` DISABLE KEYS */;
INSERT INTO `crop_categories` VALUES
(1,'Cereals','Staple grain crops such as rice, wheat, and maize','2026-12-18 16:21:00'),
(2,'Vegetables','Horticultural crops grown for edible leaves, roots, stems, or fruits','2026-12-18 16:21:00'),
(3,'Fruits','Perennial and seasonal fruit-bearing crops','2026-12-18 16:21:00'),
(4,'Pulses','Nitrogen-fixing leguminous food crops','2026-12-18 16:21:00'),
(5,'Spices','High-value aromatic spice crops','2026-12-18 16:21:00'),
(6,'Cash Crops','Commercial export and industrial crops','2026-12-18 16:21:00');
/*!40000 ALTER TABLE `crop_categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `crop_seasons`
--

DROP TABLE IF EXISTS `crop_seasons`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `crop_seasons` (
  `crop_id` int(10) unsigned NOT NULL,
  `season_id` int(10) unsigned NOT NULL,
  PRIMARY KEY (`crop_id`,`season_id`),
  KEY `idx_crop_seasons_season` (`season_id`),
  CONSTRAINT `fk_crop_seasons_crop` FOREIGN KEY (`crop_id`) REFERENCES `crops` (`crop_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_crop_seasons_season` FOREIGN KEY (`season_id`) REFERENCES `seasons` (`season_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `crop_seasons`
--

LOCK TABLES `crop_seasons` WRITE;
/*!40000 ALTER TABLE `crop_seasons` DISABLE KEYS */;
INSERT INTO `crop_seasons` VALUES
(1,2),
(2,1),
(2,2),
(3,4),
(4,1),
(4,3),
(4,4),
(5,3),
(5,4),
(6,1),
(6,2);
/*!40000 ALTER TABLE `crop_seasons` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `crops`
--

DROP TABLE IF EXISTS `crops`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `crops` (
  `crop_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `crop_category_id` int(10) unsigned NOT NULL,
  `name` varchar(120) NOT NULL,
  `scientific_name` varchar(150) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `optimal_temp_min` decimal(5,2) DEFAULT NULL,
  `optimal_temp_max` decimal(5,2) DEFAULT NULL,
  `optimal_humidity_min` decimal(5,2) DEFAULT NULL,
  `optimal_humidity_max` decimal(5,2) DEFAULT NULL,
  `optimal_soil_moisture_min` decimal(5,2) DEFAULT NULL,
  `optimal_soil_moisture_max` decimal(5,2) DEFAULT NULL,
  `optimal_ph_min` decimal(4,2) DEFAULT NULL,
  `optimal_ph_max` decimal(4,2) DEFAULT NULL,
  `growth_duration_days` smallint(5) unsigned DEFAULT NULL,
  `water_requirement` varchar(100) DEFAULT NULL,
  `soil_type` varchar(150) DEFAULT NULL,
  `planting_guide` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`crop_id`),
  UNIQUE KEY `uq_crops_name` (`name`),
  KEY `idx_crops_category` (`crop_category_id`),
  CONSTRAINT `fk_crops_category` FOREIGN KEY (`crop_category_id`) REFERENCES `crop_categories` (`crop_category_id`) ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `crops`
--

LOCK TABLES `crops` WRITE;
/*!40000 ALTER TABLE `crops` DISABLE KEYS */;
INSERT INTO `crops` VALUES
(1,1,'Rice (Paddy)','Oryza sativa','Primary staple cereal crop across Terai and mid-hills of Nepal.',20.00,35.00,60.00,85.00,60.00,90.00,5.50,7.00,120,'High (1200-1500 mm)','Clay loam with good water retention','Transplant 20-25 day old seedlings in puddled fields with 20x20 cm spacing. Maintain shallow standing water during vegetative growth and drain before harvest.','2026-12-18 16:21:00','2026-12-18 16:21:00'),
(2,1,'Maize','Zea mays','Major cereal crop suited to mid-hills and Terai farming systems.',18.00,30.00,50.00,75.00,45.00,70.00,5.80,7.00,100,'Moderate (500-800 mm)','Well-drained fertile loamy soil','Sow seeds at 60-75 cm row spacing and 20-25 cm plant spacing. Side-dress nitrogen at knee-high and tasseling stages.','2026-12-18 16:21:00','2026-12-18 16:21:00'),
(3,1,'Wheat','Triticum aestivum','Cool-season staple cereal grown mainly after paddy harvest.',12.00,25.00,45.00,65.00,40.00,65.00,6.00,7.50,115,'Moderate (450-650 mm)','Well-drained silt loam or clay loam','Sow in November-December at 20 cm row spacing. Ensure irrigation at crown root initiation, tillering, flowering, and grain filling.','2026-12-18 16:21:00','2026-12-18 16:21:00'),
(4,2,'Tomato','Solanum lycopersicum','Widely grown commercial vegetable suitable for open field and tunnel farming.',18.00,28.00,50.00,70.00,50.00,70.00,6.00,6.80,75,'Moderate, consistent','Well-drained sandy loam rich in organic matter','Transplant healthy seedlings at 60x45 cm spacing. Stake plants, prune suckers, and avoid overhead watering to reduce blight.','2026-12-18 16:21:00','2026-12-18 16:21:00'),
(5,2,'Potato','Solanum tuberosum','High-yield tuber crop cultivated across Terai, hills, and mountain valleys.',15.00,22.00,55.00,75.00,55.00,75.00,5.20,6.50,95,'Moderate','Loose, well-drained sandy loam','Plant disease-free seed tubers at 60x20 cm spacing. Earth up ridges after 30 days to protect developing tubers.','2026-12-18 16:21:00','2026-12-18 16:21:00'),
(6,5,'Ginger','Zingiber officinale','High-value spice crop well suited to shaded mid-hill slopes.',20.00,30.00,65.00,85.00,55.00,75.00,5.50,6.50,240,'Moderate to High','Well-drained loam rich in humus','Plant healthy rhizome bits with mulch cover in spring. Ensure good drainage to prevent rhizome rot.','2026-12-18 16:21:00','2026-12-18 16:21:00');
/*!40000 ALTER TABLE `crops` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `device_activity_logs`
--

DROP TABLE IF EXISTS `device_activity_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `device_activity_logs` (
  `log_id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `device_id` int(10) unsigned NOT NULL,
  `event_type` varchar(60) NOT NULL,
  `severity` enum('info','warning','error') NOT NULL DEFAULT 'info',
  `message` varchar(255) NOT NULL,
  `metadata` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (`metadata` is null or json_valid(`metadata`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`log_id`),
  KEY `idx_device_logs_device_time` (`device_id`,`created_at`),
  KEY `idx_device_logs_severity` (`severity`),
  CONSTRAINT `fk_device_logs_device` FOREIGN KEY (`device_id`) REFERENCES `iot_devices` (`device_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `device_activity_logs`
--

LOCK TABLES `device_activity_logs` WRITE;
/*!40000 ALTER TABLE `device_activity_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `device_activity_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `districts`
--

DROP TABLE IF EXISTS `districts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `districts` (
  `district_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `province_id` int(10) unsigned NOT NULL,
  `name` varchar(100) NOT NULL,
  PRIMARY KEY (`district_id`),
  UNIQUE KEY `uq_districts_province_name` (`province_id`,`name`),
  KEY `idx_districts_province` (`province_id`),
  CONSTRAINT `fk_districts_province` FOREIGN KEY (`province_id`) REFERENCES `provinces` (`province_id`) ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=156 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `districts`
--

LOCK TABLES `districts` WRITE;
/*!40000 ALTER TABLE `districts` DISABLE KEYS */;
INSERT INTO `districts` VALUES
(7,1,'Bhojpur'),
(5,1,'Dhankuta'),
(4,1,'Ilam'),
(1,1,'Jhapa'),
(8,1,'Khotang'),
(2,1,'Morang'),
(9,1,'Okhaldhunga'),
(10,1,'Panchthar'),
(11,1,'Sankhuwasabha'),
(12,1,'Solukhumbu'),
(3,1,'Sunsari'),
(13,1,'Taplejung'),
(14,1,'Terhathum'),
(6,1,'Udayapur'),
(21,2,'Bara'),
(17,2,'Dhanusha'),
(18,2,'Mahottari'),
(22,2,'Parsa'),
(20,2,'Rautahat'),
(15,2,'Saptari'),
(19,2,'Sarlahi'),
(16,2,'Siraha'),
(25,3,'Bhaktapur'),
(27,3,'Chitwan'),
(29,3,'Dhading'),
(32,3,'Dolakha'),
(23,3,'Kathmandu'),
(26,3,'Kavrepalanchok'),
(24,3,'Lalitpur'),
(28,3,'Makwanpur'),
(30,3,'Nuwakot'),
(33,3,'Ramechhap'),
(34,3,'Rasuwa'),
(35,3,'Sindhuli'),
(31,3,'Sindhupalchok'),
(42,4,'Baglung'),
(40,4,'Gorkha'),
(36,4,'Kaski'),
(39,4,'Lamjung'),
(45,4,'Manang'),
(46,4,'Mustang'),
(44,4,'Myagdi'),
(41,4,'Nawalpur'),
(43,4,'Parbat'),
(38,4,'Syangja'),
(37,4,'Tanahun'),
(55,5,'Arghakhanchi'),
(51,5,'Banke'),
(52,5,'Bardiya'),
(50,5,'Dang'),
(54,5,'Gulmi'),
(48,5,'Kapilvastu'),
(49,5,'Nawalparasi West'),
(53,5,'Palpa'),
(56,5,'Pyuthan'),
(57,5,'Rolpa'),
(58,5,'Rukum East'),
(47,5,'Rupandehi'),
(60,6,'Dailekh'),
(66,6,'Dolpa'),
(67,6,'Humla'),
(61,6,'Jajarkot'),
(62,6,'Jumla'),
(63,6,'Kalikot'),
(68,6,'Mugu'),
(65,6,'Rukum West'),
(64,6,'Salyan'),
(59,6,'Surkhet'),
(74,7,'Achham'),
(72,7,'Baitadi'),
(75,7,'Bajhang'),
(76,7,'Bajura'),
(71,7,'Dadeldhura'),
(77,7,'Darchula'),
(73,7,'Doti'),
(69,7,'Kailali'),
(70,7,'Kanchanpur');
/*!40000 ALTER TABLE `districts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `farmers`
--

DROP TABLE IF EXISTS `farmers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `farmers` (
  `farmer_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `farm_name` varchar(150) DEFAULT NULL,
  `farm_size` decimal(10,2) DEFAULT NULL,
  `farm_size_unit` enum('ropani','bigha','kattha','hectare','acre','sqm') DEFAULT 'ropani',
  `province_id` int(10) unsigned DEFAULT NULL,
  `district_id` int(10) unsigned DEFAULT NULL,
  `municipality` varchar(150) DEFAULT NULL,
  `ward_no` varchar(20) DEFAULT NULL,
  `address_line` varchar(255) DEFAULT NULL,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `farming_type` enum('organic','conventional','mixed','hydroponic') DEFAULT 'conventional',
  `years_experience` smallint(5) unsigned DEFAULT NULL,
  `bio` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`farmer_id`),
  UNIQUE KEY `uq_farmers_user` (`user_id`),
  KEY `idx_farmers_province` (`province_id`),
  KEY `idx_farmers_district` (`district_id`),
  CONSTRAINT `fk_farmers_district` FOREIGN KEY (`district_id`) REFERENCES `districts` (`district_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_farmers_province` FOREIGN KEY (`province_id`) REFERENCES `provinces` (`province_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_farmers_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_farmers_size_nonneg` CHECK (`farm_size` is null or `farm_size` >= 0)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `farmers`
--

LOCK TABLES `farmers` WRITE;
/*!40000 ALTER TABLE `farmers` DISABLE KEYS */;
/*!40000 ALTER TABLE `farmers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `inventory`
--

DROP TABLE IF EXISTS `inventory`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `inventory` (
  `inventory_id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `category_id` int(10) unsigned DEFAULT NULL,
  `unit_id` int(10) unsigned DEFAULT NULL,
  `product_name` varchar(150) NOT NULL,
  `category` varchar(100) DEFAULT NULL,
  `quantity` decimal(10,2) NOT NULL,
  `reserved_quantity` decimal(10,2) NOT NULL DEFAULT 0.00,
  `unit` varchar(30) NOT NULL,
  `description` text DEFAULT NULL,
  `harvest_date` date DEFAULT NULL,
  `expiry_date` date DEFAULT NULL,
  `status` enum('in_stock','low_stock','out_of_stock','archived') NOT NULL DEFAULT 'in_stock',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`inventory_id`),
  KEY `idx_inventory_category_id` (`category_id`),
  KEY `idx_inventory_unit_id` (`unit_id`),
  KEY `idx_inventory_status` (`status`),
  KEY `idx_inventory_user_status` (`user_id`,`status`),
  KEY `idx_inventory_product_name` (`product_name`),
  CONSTRAINT `fk_inventory_category` FOREIGN KEY (`category_id`) REFERENCES `product_categories` (`category_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_unit` FOREIGN KEY (`unit_id`) REFERENCES `units` (`unit_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `inventory_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `chk_inventory_quantity_nonneg` CHECK (`quantity` >= 0),
  CONSTRAINT `chk_inventory_reserved_nonneg` CHECK (`reserved_quantity` >= 0),
  CONSTRAINT `chk_inventory_reserved_le_qty` CHECK (`reserved_quantity` <= `quantity`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inventory`
--

LOCK TABLES `inventory` WRITE;
/*!40000 ALTER TABLE `inventory` DISABLE KEYS */;
INSERT INTO `inventory` VALUES
(1,1,1,1,'Rice','Grains',100.00,0.00,'kg','Locally produced rice',NULL,NULL,'in_stock','2026-12-18 15:17:10','2026-12-18 16:21:00');
/*!40000 ALTER TABLE `inventory` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `iot_devices`
--

DROP TABLE IF EXISTS `iot_devices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `iot_devices` (
  `device_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `farmer_id` int(10) unsigned DEFAULT NULL,
  `device_uid` varchar(80) NOT NULL,
  `device_name` varchar(120) NOT NULL,
  `device_type` enum('soil_sensor','weather_station','irrigation_controller','multi_sensor','gateway','other') NOT NULL DEFAULT 'multi_sensor',
  `firmware_version` varchar(40) DEFAULT '1.0.0',
  `data_source` enum('device_api','blynk','demo') NOT NULL DEFAULT 'device_api',
  `blynk_template_id` varchar(80) DEFAULT NULL,
  `blynk_token_env_key` varchar(100) DEFAULT NULL,
  `blynk_pin_map` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (`blynk_pin_map` is null or json_valid(`blynk_pin_map`)),
  `location_label` varchar(150) DEFAULT NULL,
  `api_key_hash` varchar(255) NOT NULL,
  `api_key_prefix` varchar(16) NOT NULL,
  `status` enum('active','inactive','maintenance','offline') NOT NULL DEFAULT 'active',
  `last_seen_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`device_id`),
  UNIQUE KEY `uq_iot_devices_uid` (`device_uid`),
  KEY `idx_iot_devices_user` (`user_id`),
  KEY `idx_iot_devices_farmer` (`farmer_id`),
  KEY `idx_iot_devices_status` (`status`),
  KEY `idx_iot_devices_key_prefix` (`api_key_prefix`),
  CONSTRAINT `fk_iot_devices_farmer` FOREIGN KEY (`farmer_id`) REFERENCES `farmers` (`farmer_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_iot_devices_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `iot_devices`
--

LOCK TABLES `iot_devices` WRITE;
/*!40000 ALTER TABLE `iot_devices` DISABLE KEYS */;
/*!40000 ALTER TABLE `iot_devices` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `marketplace`
--

DROP TABLE IF EXISTS `marketplace`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `marketplace` (
  `listing_id` int(11) NOT NULL AUTO_INCREMENT,
  `inventory_id` int(11) NOT NULL,
  `seller_id` int(11) NOT NULL,
  `title` varchar(180) DEFAULT NULL,
  `price_per_unit` decimal(10,2) NOT NULL,
  `selling_quantity` decimal(10,2) NOT NULL,
  `min_order_quantity` decimal(10,2) NOT NULL DEFAULT 1.00,
  `location_note` varchar(255) DEFAULT NULL,
  `status` enum('available','sold','inactive') NOT NULL DEFAULT 'available',
  `available_from` date DEFAULT NULL,
  `available_until` date DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`listing_id`),
  UNIQUE KEY `inventory_id` (`inventory_id`),
  KEY `idx_marketplace_seller` (`seller_id`),
  KEY `idx_marketplace_status` (`status`),
  KEY `idx_marketplace_status_price` (`status`,`price_per_unit`),
  CONSTRAINT `fk_marketplace_seller` FOREIGN KEY (`seller_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `marketplace_ibfk_1` FOREIGN KEY (`inventory_id`) REFERENCES `inventory` (`inventory_id`) ON DELETE CASCADE,
  CONSTRAINT `chk_marketplace_price_pos` CHECK (`price_per_unit` > 0),
  CONSTRAINT `chk_marketplace_qty_nonneg` CHECK (`selling_quantity` >= 0),
  CONSTRAINT `chk_marketplace_min_order_pos` CHECK (`min_order_quantity` > 0),
  CONSTRAINT `chk_marketplace_qty_valid` CHECK (`selling_quantity` >= 0 and `price_per_unit` > 0)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `marketplace`
--

LOCK TABLES `marketplace` WRITE;
/*!40000 ALTER TABLE `marketplace` DISABLE KEYS */;
INSERT INTO `marketplace` VALUES
(1,1,1,'Rice',80.00,50.00,1.00,NULL,'available',NULL,NULL,'2026-12-18 15:22:39','2026-12-18 16:21:00');
/*!40000 ALTER TABLE `marketplace` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `notification_id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `type` enum('system','order','inventory','marketplace','iot_alert','announcement') NOT NULL DEFAULT 'system',
  `title` varchar(160) NOT NULL,
  `message` text NOT NULL,
  `related_entity_type` varchar(60) DEFAULT NULL,
  `related_entity_id` bigint(20) DEFAULT NULL,
  `is_read` tinyint(1) NOT NULL DEFAULT 0,
  `read_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`notification_id`),
  KEY `idx_notifications_user_read_time` (`user_id`,`is_read`,`created_at`),
  KEY `idx_notifications_type` (`type`),
  CONSTRAINT `fk_notifications_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notifications`
--

LOCK TABLES `notifications` WRITE;
/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_items`
--

DROP TABLE IF EXISTS `order_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_items` (
  `order_item_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `order_id` int(10) unsigned NOT NULL,
  `listing_id` int(11) NOT NULL,
  `inventory_id` int(11) NOT NULL,
  `product_name` varchar(150) NOT NULL,
  `unit` varchar(30) NOT NULL,
  `quantity` decimal(10,2) NOT NULL,
  `unit_price` decimal(10,2) NOT NULL,
  `subtotal` decimal(12,2) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`order_item_id`),
  KEY `idx_order_items_order` (`order_id`),
  KEY `idx_order_items_listing` (`listing_id`),
  KEY `idx_order_items_inventory` (`inventory_id`),
  CONSTRAINT `fk_order_items_inventory` FOREIGN KEY (`inventory_id`) REFERENCES `inventory` (`inventory_id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_order_items_listing` FOREIGN KEY (`listing_id`) REFERENCES `marketplace` (`listing_id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_order_items_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`order_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_order_items_qty_pos` CHECK (`quantity` > 0),
  CONSTRAINT `chk_order_items_price_pos` CHECK (`unit_price` > 0),
  CONSTRAINT `chk_order_items_subtotal_nonneg` CHECK (`subtotal` >= 0)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_items`
--

LOCK TABLES `order_items` WRITE;
/*!40000 ALTER TABLE `order_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `orders`
--

DROP TABLE IF EXISTS `orders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `orders` (
  `order_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `order_number` varchar(40) NOT NULL,
  `buyer_id` int(11) NOT NULL,
  `seller_id` int(11) NOT NULL,
  `status` enum('pending','confirmed','processing','shipped','delivered','cancelled') NOT NULL DEFAULT 'pending',
  `total_amount` decimal(12,2) NOT NULL,
  `currency` char(3) NOT NULL DEFAULT 'NPR',
  `delivery_address` varchar(255) NOT NULL,
  `delivery_phone` varchar(30) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `cancelled_reason` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`order_id`),
  UNIQUE KEY `uq_orders_number` (`order_number`),
  KEY `idx_orders_buyer` (`buyer_id`),
  KEY `idx_orders_seller` (`seller_id`),
  KEY `idx_orders_status` (`status`),
  KEY `idx_orders_created_at` (`created_at`),
  CONSTRAINT `fk_orders_buyer` FOREIGN KEY (`buyer_id`) REFERENCES `users` (`user_id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_orders_seller` FOREIGN KEY (`seller_id`) REFERENCES `users` (`user_id`) ON UPDATE CASCADE,
  CONSTRAINT `chk_orders_total_pos` CHECK (`total_amount` >= 0)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `orders`
--

LOCK TABLES `orders` WRITE;
/*!40000 ALTER TABLE `orders` DISABLE KEYS */;
/*!40000 ALTER TABLE `orders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_categories`
--

DROP TABLE IF EXISTS `product_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_categories` (
  `category_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `slug` varchar(120) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`category_id`),
  UNIQUE KEY `uq_product_categories_name` (`name`),
  UNIQUE KEY `uq_product_categories_slug` (`slug`)
) ENGINE=InnoDB AUTO_INCREMENT=20 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_categories`
--

LOCK TABLES `product_categories` WRITE;
/*!40000 ALTER TABLE `product_categories` DISABLE KEYS */;
INSERT INTO `product_categories` VALUES
(1,'Grains','grains','Rice, wheat, maize, millet, barley, and other cereal grains',1,'2026-12-18 16:21:00','2026-12-18 16:21:00'),
(2,'Vegetables','vegetables','Fresh seasonal vegetables and leafy greens',1,'2026-12-18 16:21:00','2026-12-18 16:21:00'),
(3,'Fruits','fruits','Fresh orchard and tropical fruits',1,'2026-12-18 16:21:00','2026-12-18 16:21:00'),
(4,'Pulses & Legumes','pulses-legumes','Lentils, beans, chickpeas, and soybeans',1,'2026-12-18 16:21:00','2026-12-18 16:21:00'),
(5,'Spices & Herbs','spices-herbs','Ginger, turmeric, cardamom, garlic, chili, and herbs',1,'2026-12-18 16:21:00','2026-12-18 16:21:00'),
(6,'Seeds & Saplings','seeds-saplings','Certified seeds, seedlings, and nursery plants',1,'2026-12-18 16:21:00','2026-12-18 16:21:00'),
(7,'Dairy & Livestock','dairy-livestock','Milk, ghee, honey, eggs, and farm produce',1,'2026-12-18 16:21:00','2026-12-18 16:21:00'),
(8,'Cash Crops','cash-crops','Tea, coffee, sugarcane, jute, and oilseeds',1,'2026-12-18 16:21:00','2026-12-18 16:21:00'),
(9,'Organic Fertilizers','organic-fertilizers','Compost, vermicompost, and bio-inputs',1,'2026-12-18 16:21:00','2026-12-18 16:21:00');
/*!40000 ALTER TABLE `product_categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `provinces`
--

DROP TABLE IF EXISTS `provinces`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `provinces` (
  `province_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `code` varchar(20) NOT NULL,
  PRIMARY KEY (`province_id`),
  UNIQUE KEY `uq_provinces_name` (`name`),
  UNIQUE KEY `uq_provinces_code` (`code`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `provinces`
--

LOCK TABLES `provinces` WRITE;
/*!40000 ALTER TABLE `provinces` DISABLE KEYS */;
INSERT INTO `provinces` VALUES
(1,'Koshi Province','NP-P1'),
(2,'Madhesh Province','NP-P2'),
(3,'Bagmati Province','NP-P3'),
(4,'Gandaki Province','NP-P4'),
(5,'Lumbini Province','NP-P5'),
(6,'Karnali Province','NP-P6'),
(7,'Sudurpashchim Province','NP-P7');
/*!40000 ALTER TABLE `provinces` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `rate_limits`
--

DROP TABLE IF EXISTS `rate_limits`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `rate_limits` (
  `rate_limit_id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `bucket_key` varchar(180) NOT NULL,
  `attempts` int(10) unsigned NOT NULL DEFAULT 1,
  `window_start` datetime NOT NULL,
  `expires_at` datetime NOT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`rate_limit_id`),
  UNIQUE KEY `uq_rate_limits_bucket` (`bucket_key`),
  KEY `idx_rate_limits_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `rate_limits`
--

LOCK TABLES `rate_limits` WRITE;
/*!40000 ALTER TABLE `rate_limits` DISABLE KEYS */;
/*!40000 ALTER TABLE `rate_limits` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `roles`
--

DROP TABLE IF EXISTS `roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `roles` (
  `role_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `role_name` varchar(40) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`role_id`),
  UNIQUE KEY `uq_roles_name` (`role_name`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `roles`
--

LOCK TABLES `roles` WRITE;
/*!40000 ALTER TABLE `roles` DISABLE KEYS */;
INSERT INTO `roles` VALUES
(1,'farmer','Farmer managing farm profile, inventory, marketplace listings, orders, and IoT devices','2026-12-18 16:21:00'),
(2,'buyer','Buyer browsing marketplace listings and placing orders','2026-12-18 16:21:00'),
(3,'admin','System administrator managing users, marketplace, reference data, and settings','2026-12-18 16:21:00');
/*!40000 ALTER TABLE `roles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `schema_migrations`
--

DROP TABLE IF EXISTS `schema_migrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `schema_migrations` (
  `migration_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `migration_name` varchar(150) NOT NULL,
  `applied_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`migration_id`),
  UNIQUE KEY `uq_schema_migrations_name` (`migration_name`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `schema_migrations`
--

LOCK TABLES `schema_migrations` WRITE;
/*!40000 ALTER TABLE `schema_migrations` DISABLE KEYS */;
INSERT INTO `schema_migrations` VALUES
(1,'001_upgrade_agrosathi_schema','2026-12-18 16:21:00'),
(2,'001_reference_data_seed','2026-12-18 16:21:00'),
(5,'002_complete_backend_schema','2026-12-19 03:52:39'),
(6,'003_seed_agriculture_content','2026-12-19 03:52:40'),
(7,'004_backend_hardening','2026-12-19 04:48:24');
/*!40000 ALTER TABLE `schema_migrations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `seasons`
--

DROP TABLE IF EXISTS `seasons`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seasons` (
  `season_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(60) NOT NULL,
  `start_month` tinyint(3) unsigned NOT NULL,
  `end_month` tinyint(3) unsigned NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`season_id`),
  UNIQUE KEY `uq_seasons_name` (`name`),
  CONSTRAINT `chk_seasons_start_month` CHECK (`start_month` between 1 and 12),
  CONSTRAINT `chk_seasons_end_month` CHECK (`end_month` between 1 and 12)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `seasons`
--

LOCK TABLES `seasons` WRITE;
/*!40000 ALTER TABLE `seasons` DISABLE KEYS */;
INSERT INTO `seasons` VALUES
(1,'Spring',3,5,'Pre-monsoon season (Chaitra - Jestha)'),
(2,'Monsoon',6,8,'Main wet farming season (Asar - Bhadra)'),
(3,'Autumn',9,11,'Post-monsoon harvest and planting (Aswin - Mangsir)'),
(4,'Winter',12,2,'Cool dry season (Poush - Falgun)');
/*!40000 ALTER TABLE `seasons` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sensor_readings`
--

DROP TABLE IF EXISTS `sensor_readings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `sensor_readings` (
  `reading_id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `device_id` int(10) unsigned NOT NULL,
  `temperature` decimal(6,2) DEFAULT NULL,
  `humidity` decimal(5,2) DEFAULT NULL,
  `soil_moisture` decimal(5,2) DEFAULT NULL,
  `soil_ph` decimal(4,2) DEFAULT NULL,
  `water_level` decimal(7,2) DEFAULT NULL,
  `light_intensity` decimal(10,2) DEFAULT NULL,
  `rainfall_mm` decimal(8,2) DEFAULT NULL,
  `battery_level` decimal(5,2) DEFAULT NULL,
  `source` enum('device_api','blynk','demo','manual') NOT NULL DEFAULT 'device_api',
  `extra_metrics` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (`extra_metrics` is null or json_valid(`extra_metrics`)),
  `recorded_at` datetime NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`reading_id`),
  KEY `idx_sensor_readings_device_time` (`device_id`,`recorded_at`),
  KEY `idx_sensor_readings_source` (`source`),
  CONSTRAINT `fk_sensor_readings_device` FOREIGN KEY (`device_id`) REFERENCES `iot_devices` (`device_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_sensor_ranges` CHECK ((`humidity` is null or `humidity` >= 0 and `humidity` <= 100) and (`soil_moisture` is null or `soil_moisture` >= 0 and `soil_moisture` <= 100) and (`soil_ph` is null or `soil_ph` >= 0 and `soil_ph` <= 14) and (`water_level` is null or `water_level` >= 0) and (`light_intensity` is null or `light_intensity` >= 0) and (`battery_level` is null or `battery_level` >= 0 and `battery_level` <= 100) and (`temperature` is null or `temperature` >= -40 and `temperature` <= 85))
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sensor_readings`
--

LOCK TABLES `sensor_readings` WRITE;
/*!40000 ALTER TABLE `sensor_readings` DISABLE KEYS */;
/*!40000 ALTER TABLE `sensor_readings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `system_settings`
--

DROP TABLE IF EXISTS `system_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `system_settings` (
  `setting_key` varchar(100) NOT NULL,
  `setting_value` text DEFAULT NULL,
  `value_type` enum('string','integer','boolean','json') NOT NULL DEFAULT 'string',
  `description` varchar(255) DEFAULT NULL,
  `updated_by` int(11) DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`setting_key`),
  KEY `idx_system_settings_updated_by` (`updated_by`),
  CONSTRAINT `fk_system_settings_user` FOREIGN KEY (`updated_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `system_settings`
--

LOCK TABLES `system_settings` WRITE;
/*!40000 ALTER TABLE `system_settings` DISABLE KEYS */;
INSERT INTO `system_settings` VALUES
('allow_public_registration','true','boolean','Allow new users to self-register',NULL,'2026-12-18 16:21:00'),
('app_campaign','जय देश! जय किसान!','string','AgroSathi campaign motto',NULL,'2026-12-19 03:52:40'),
('app_name','AgroSathi','string','Application display name',NULL,'2026-12-18 16:21:00'),
('app_tagline','किसानको साथी, प्रविधिको साथ।','string','AgroSathi tagline',NULL,'2026-12-19 03:52:40'),
('blynk_api_base_url','https://blynk.cloud/external/api','string','Base URL for Blynk Cloud HTTPS External API',NULL,'2026-12-19 04:48:24'),
('blynk_demo_mode','true','boolean','Use clearly labelled demo mode when live Blynk token is not configured',NULL,'2026-12-19 03:52:40'),
('default_currency','NPR','string','Default marketplace currency',NULL,'2026-12-18 16:21:00'),
('low_stock_threshold','10','integer','Inventory quantity threshold for low_stock status',NULL,'2026-12-18 16:21:00'),
('max_iot_batch_size','100','integer','Maximum readings accepted per IoT batch ingest request',NULL,'2026-12-18 16:21:00'),
('rate_limit_login_max','10','integer','Maximum login attempts per window per IP/email',NULL,'2026-12-19 04:48:24'),
('rate_limit_window_seconds','300','integer','Rate limit window length in seconds',NULL,'2026-12-19 04:48:24'),
('session_lifetime_seconds','7200','integer','Idle session timeout in seconds',NULL,'2026-12-18 16:21:00');
/*!40000 ALTER TABLE `system_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `transactions`
--

DROP TABLE IF EXISTS `transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `transactions` (
  `transaction_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `order_id` int(10) unsigned NOT NULL,
  `payer_id` int(11) NOT NULL,
  `payee_id` int(11) NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `currency` char(3) NOT NULL DEFAULT 'NPR',
  `payment_method` enum('cash_on_delivery','bank_transfer','esewa','khalti','other') NOT NULL DEFAULT 'cash_on_delivery',
  `payment_status` enum('pending','completed','failed','refunded') NOT NULL DEFAULT 'pending',
  `reference_code` varchar(100) DEFAULT NULL,
  `paid_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`transaction_id`),
  UNIQUE KEY `uq_transactions_reference` (`reference_code`),
  KEY `idx_transactions_order` (`order_id`),
  KEY `idx_transactions_payer` (`payer_id`),
  KEY `idx_transactions_payee` (`payee_id`),
  KEY `idx_transactions_status` (`payment_status`),
  CONSTRAINT `fk_transactions_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`order_id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_transactions_payee` FOREIGN KEY (`payee_id`) REFERENCES `users` (`user_id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_transactions_payer` FOREIGN KEY (`payer_id`) REFERENCES `users` (`user_id`) ON UPDATE CASCADE,
  CONSTRAINT `chk_transactions_amount_nonneg` CHECK (`amount` >= 0)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `transactions`
--

LOCK TABLES `transactions` WRITE;
/*!40000 ALTER TABLE `transactions` DISABLE KEYS */;
/*!40000 ALTER TABLE `transactions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `units`
--

DROP TABLE IF EXISTS `units`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `units` (
  `unit_id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(50) NOT NULL,
  `symbol` varchar(20) NOT NULL,
  `unit_type` enum('weight','volume','count','area') NOT NULL DEFAULT 'weight',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`unit_id`),
  UNIQUE KEY `uq_units_name` (`name`),
  UNIQUE KEY `uq_units_symbol` (`symbol`)
) ENGINE=InnoDB AUTO_INCREMENT=24 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `units`
--

LOCK TABLES `units` WRITE;
/*!40000 ALTER TABLE `units` DISABLE KEYS */;
INSERT INTO `units` VALUES
(1,'Kilogram','kg','weight','2026-12-18 16:21:00'),
(2,'Gram','g','weight','2026-12-18 16:21:00'),
(3,'Quintal','quintal','weight','2026-12-18 16:21:00'),
(4,'Metric Ton','ton','weight','2026-12-18 16:21:00'),
(5,'Liter','L','volume','2026-12-18 16:21:00'),
(6,'Milliliter','mL','volume','2026-12-18 16:21:00'),
(7,'Piece','pcs','count','2026-12-18 16:21:00'),
(8,'Dozen','dozen','count','2026-12-18 16:21:00'),
(9,'Bundle','bundle','count','2026-12-18 16:21:00'),
(10,'Bag','bag','count','2026-12-18 16:21:00'),
(11,'Box','box','count','2026-12-18 16:21:00');
/*!40000 ALTER TABLE `units` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user_sessions`
--

DROP TABLE IF EXISTS `user_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_sessions` (
  `session_id` varchar(128) NOT NULL,
  `user_id` int(11) NOT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `last_activity_at` datetime NOT NULL,
  `expires_at` datetime NOT NULL,
  `revoked_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`session_id`),
  KEY `idx_user_sessions_user` (`user_id`),
  KEY `idx_user_sessions_expires` (`expires_at`),
  CONSTRAINT `fk_user_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_sessions`
--

LOCK TABLES `user_sessions` WRITE;
/*!40000 ALTER TABLE `user_sessions` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_sessions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `user_id` int(11) NOT NULL AUTO_INCREMENT,
  `role_id` int(10) unsigned NOT NULL DEFAULT 1,
  `full_name` varchar(100) NOT NULL,
  `email` varchar(150) NOT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `password_hash` varchar(255) NOT NULL,
  `status` enum('active','inactive','suspended') NOT NULL DEFAULT 'active',
  `email_verified_at` datetime DEFAULT NULL,
  `last_login_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `email` (`email`),
  KEY `idx_users_role_id` (`role_id`),
  KEY `idx_users_status` (`status`),
  CONSTRAINT `fk_users_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`role_id`) ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES
(1,1,'Test Farmer','farmer@example.com','9800000000','$2y$10$o96f3KKTppp25zwBSsua7eBXqB6Ej0taF1wYjNOP.bCKL5qo5UoYa','active',NULL,NULL,'2026-12-18 15:10:25','2026-12-18 16:21:00');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping events for database 'agrosathi_db'
--

--
-- Dumping routines for database 'agrosathi_db'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-19 10:33:25
