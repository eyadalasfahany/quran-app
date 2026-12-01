-- MariaDB dump (FIXTURE, placeholder rows only)
-- Dump completed on 2001-02-03 04:05:06
DROP TABLE IF EXISTS `HadithTable`;
LOCK TABLES `HadithTable` WRITE;
/*!40000 ALTER TABLE `HadithTable` DISABLE KEYS */;
INSERT INTO `HadithTable` VALUES
('hisn','1',1.00,'1','1','1',1,1,'FIXTURE bab',NULL,NULL,1,'FIXTURE bab','<span class="translation">FIXTURE translation 1</span>',NULL,NULL,NULL),
('hisn','1',1.00,'1','1','2',2,2,'FIXTURE bab',NULL,NULL,2,'FIXTURE bab','<span class="translation">FIXTURE outer <span class="x">FIXTURE inner</span> FIXTURE end</span>',NULL,NULL,NULL),
('hisn','1',1.00,'1','1','3',3,3,'FIXTURE bab',NULL,NULL,3,'FIXTURE bab','<span class="translation">FIXTURE text<sup>1</sup></span>',NULL,NULL,NULL),
('hisn','1',1.00,'1','1','4',4,4,'FIXTURE bab',NULL,NULL,4,'FIXTURE bab','FIXTURE no translation span',NULL,NULL,NULL),
('bukhari','1',1.00,'1','1','5',5,5,'FIXTURE bab',NULL,NULL,5,'FIXTURE','FIXTURE',NULL,NULL,NULL);
/*!40000 ALTER TABLE `HadithTable` ENABLE KEYS */;
UNLOCK TABLES;
-- Dump completed on 2001-02-03 04:05:06
