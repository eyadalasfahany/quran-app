-- MariaDB dump (FIXTURE, placeholder rows only)
-- Dump completed on 2001-02-03 04:05:06
DROP TABLE IF EXISTS `HadithTable`;
LOCK TABLES `HadithTable` WRITE;
/*!40000 ALTER TABLE `HadithTable` DISABLE KEYS */;
INSERT INTO `HadithTable` VALUES
('hisn','1',1.00,'1','1','1',1,2,'باب تجريبي ١','نص تجريبي \'١\' ثان\nسطر',NULL,3,'FIXTURE bab','FIXTURE text',NULL,NULL,NULL),
('hisn','1',1.00,'1','1','2',2,1,'باب تجريبي ١',NULL,NULL,4,'FIXTURE bab','FIXTURE text',NULL,NULL,NULL),
('bukhari','1',1.00,'1','1','3',3,5,'باب تجريبي','نص تجريبي ثالث',NULL,6,'FIXTURE','FIXTURE',NULL,NULL,NULL);
/*!40000 ALTER TABLE `HadithTable` ENABLE KEYS */;
UNLOCK TABLES;
-- Dump completed on 2001-02-03 04:05:06
