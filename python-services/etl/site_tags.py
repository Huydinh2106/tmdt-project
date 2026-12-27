"""Named Hanoi sites outside the original trade rules. OSM tags are primary."""
import re

# Traffic infrastructure is kept out of the POI supply and anchor metrics.
TRANSPORT_CATEGORIES = ("Ga & Bến xe", "Trạm xăng", "Trạm sạc xe điện", "Bãi đỗ xe",
                        "Cho thuê xe đạp", "Đăng kiểm xe", "Bến du thuyền")
# The legacy feed classified a bus platform as a hotel due to a secondary tourism tag.
LEGACY_PLATFORM = "node/7162770672"


def cached_transport(props):
    return (props.get("category") in TRANSPORT_CATEGORIES
            or props.get("attributes", {}).get("osm_id") == LEGACY_PLATFORM)


TRANSPORT_TAGS = {
    "amenity": {"bus_station": "Bến xe", "ferry_terminal": "Bến phà", "fuel": "Trạm xăng",
                "parking": "Bãi đỗ xe", "motorcycle_parking": "Bãi đỗ xe", "bicycle_parking": "Bãi đỗ xe",
                "charging_station": "Trạm sạc xe điện", "bicycle_rental": "Cho thuê xe đạp",
                "vehicle_inspection": "Đăng kiểm xe", "taxi": "Điểm đón taxi"},
    "railway": {"station": "Ga đường sắt", "halt": "Ga đường sắt", "subway_entrance": "Lối vào ga metro"},
    "aeroway": {"aerodrome": "Sân bay", "terminal": "Nhà ga hàng không"},
    "public_transport": {"station": "Ga & Bến xe"},
    "highway": {"rest_area": "Trạm dừng nghỉ"},
    "industrial": {"port": "Cảng"},
    "leisure": {"marina": "Bến du thuyền"},
}


def transport_type(tags):
    if tags.get("railway") == "station":
        if tags.get("aerialway") == "station":
            return "Ga cáp treo"
        if tags.get("station") == "subway":
            return "Ga metro"
    if tags.get("highway") == "bus_stop" or (tags.get("public_transport") == "platform"
                                           and tags.get("bus") == "yes"):
        return "Điểm dừng xe buýt"
    if tags.get("amenity") == "vending_machine" and tags.get("vending") == "battery_swap":
        return "Tủ đổi pin"
    for key, rules in TRANSPORT_TAGS.items():
        if label := rules.get(tags.get(key)):
            return label
    return None


SPORTS = {"soccer": "Sân bóng đá", "basketball": "Sân bóng rổ", "badminton": "Sân cầu lông",
          "volleyball": "Sân bóng chuyền", "pickleball": "Sân pickleball", "tennis": "Sân quần vợt",
          "table_tennis": "Bóng bàn", "billiards": "Billiards", "yoga": "Yoga", "swimming": "Bể bơi"}
SUBTYPES = {
    "shop": {"mobile_phone": "Điện thoại", "computer": "Máy tính", "furniture": "Nội thất",
             "shoes": "Giày dép", "jewelry": "Trang sức", "watches": "Đồng hồ", "optician": "Kính mắt",
             "clothes": "Quần áo", "cosmetics": "Mỹ phẩm", "massage": "Massage", "hardware": "Kim khí"},
    "amenity": {"kindergarten": "Mầm non", "language_school": "Trường ngoại ngữ",
                "driving_school": "Trường dạy lái xe", "music_school": "Trường âm nhạc", "cinema": "Rạp phim"},
    "office": {"estate_agent": "Môi giới bất động sản", "insurance": "Văn phòng bảo hiểm",
               "government": "Cơ quan nhà nước", "coworking": "Không gian làm việc chung",
               "telecommunication": "Văn phòng viễn thông", "it": "Văn phòng công nghệ"},
    "leisure": {"fitness_centre": "Phòng tập thể hình", "sports_centre": "Trung tâm thể thao",
                "stadium": "Sân vận động", "park": "Công viên"},
    "tourism": {"hotel": "Khách sạn", "hostel": "Nhà trọ du lịch", "guest_house": "Nhà khách & Nhà nghỉ"},
}


def subtype(tags):
    if tags.get("leisure") in {"pitch", "sports_centre", "fitness_centre"}:
        if sport := SPORTS.get(tags.get("sport")):
            return sport
    for key, rules in SUBTYPES.items():
        if label := rules.get(tags.get(key)):
            return label
    return None


# Remaining tags are checked only for named, active sites.
SITE_TAGS = {
    "amenity": {
        "place_of_worship": "Cơ sở tín ngưỡng & Tôn giáo", "monastery": "Cơ sở tín ngưỡng & Tôn giáo",
        "police": "Trụ sở công an", "townhall": "Trụ sở chính quyền", "fire_station": "Phòng cháy & Cứu nạn",
        "courthouse": "Tòa án", "social_facility": "Cơ sở trợ giúp xã hội", "social_centre": "Cơ sở trợ giúp xã hội",
        "studio": "Phòng thu & Trường quay", "photo_booth": "Nhiếp ảnh", "childcare": "Mầm non",
        "coworking_space": "Không gian làm việc chung", "funeral_hall": "Dịch vụ tang lễ",
        "bbq": "Khu nướng ngoài trời", "vending_machine": "Máy bán hàng tự động",
        "fountain": "Đài phun nước", "animal_shelter": "Cứu hộ động vật",
        "recycling": "Điểm tái chế", "grave_yard": "Nghĩa trang", "crematorium": "Dịch vụ tang lễ",
    },
    "office": {
        "diplomatic": "Cơ quan ngoại giao", "university": "Văn phòng đại học",
        "association": "Hội & Tổ chức xã hội", "ngo": "Hội & Tổ chức xã hội", "foundation": "Hội & Tổ chức xã hội",
        "union": "Công đoàn", "energy_supplier": "Dịch vụ điện", "water_utility": "Dịch vụ nước",
        "consulting": "Tư vấn", "property_management": "Quản lý bất động sản",
        "geodesist": "Trắc địa", "surveyor": "Trắc địa", "delivery": "Giao nhận & Kho vận",
        "moving_company": "Giao nhận & Kho vận", "transport": "Giao nhận & Kho vận",
        "guide": "Dịch vụ lữ hành", "advertising_agency": "Quảng cáo", "archive": "Lưu trữ",
        "yes": "Văn phòng", "political_party": "Trụ sở tổ chức chính trị",
    },
    "shop": {
        "alcohol": "Cửa hàng rượu bia", "wine": "Cửa hàng rượu bia", "trade": "Vật tư chuyên dụng",
        "tattoo": "Xăm nghệ thuật", "video_games": "Cửa hàng trò chơi điện tử", "musical_instrument": "Nhạc cụ",
        "lottery": "Đại lý xổ số", "funeral_directors": "Dịch vụ tang lễ", "camera": "Thiết bị nhiếp ảnh",
        "gas": "Cửa hàng gas", "telecommunication": "Dịch vụ viễn thông", "candles": "Nến & Đồ trang trí",
        "chocolate": "Bánh kẹo", "hifi": "Thiết bị âm thanh", "water": "Nước uống",
        "agrarian": "Vật tư nông nghiệp", "fabric": "Vải & Phụ liệu", "repair": "Dịch vụ sửa chữa",
        "kiosk": "Kiốt", "radiotechnics": "Thiết bị điện tử", "shoe_repair": "Sửa giày",
        "hairdresser_supply": "Dụng cụ làm tóc", "religion": "Đồ thờ", "vacuum_cleaner": "Điện máy & Gia dụng",
        "second_hand": "Đồ cũ", "nutrition_supplements": "Thực phẩm bổ sung", "locksmith": "Dịch vụ khóa",
        "medical_supply": "Thiết bị y tế", "ceramics": "Quà tặng & Mỹ nghệ", "frame": "Khung tranh",
        "electrical": "Thiết bị điện", "herbalist": "Dược liệu", "maps": "Sách & Văn phòng phẩm",
        "safety_equipment": "Thiết bị an toàn", "antiques": "Đồ cổ", "yes": "Cửa hàng khác",
        "truck": "Kinh doanh xe tải", "wigs": "Tóc giả", "window_blind": "Nội thất",
    },
    "craft": {
        "electronics_repair": "Sửa điện tử", "watchmaker": "Sửa đồng hồ", "electrician": "Dịch vụ điện",
        "metal_construction": "Cơ khí", "shoemaker": "Giày dép", "car_painter": "Sơn xe",
        "agricultural_engines": "Máy nông nghiệp", "tiler": "Ốp lát", "photographic_laboratory": "Nhiếp ảnh",
        "builder": "Kiến trúc & Xây dựng", "brewery": "Sản xuất bia",
    },
    "tourism": {"artwork": "Tác phẩm nghệ thuật", "information": "Thông tin du lịch",
                "viewpoint": "Điểm ngắm cảnh", "aquarium": "Thủy cung", "picnic_site": "Dã ngoại",
                "caravan_site": "Khu cắm trại"},
    "leisure": {"playground": "Sân chơi", "garden": "Vườn hoa & Vườn cảnh", "fishing": "Câu cá",
                "fitness_station": "Điểm tập thể dục", "sauna": "Xông hơi",
                "horse_riding": "Cưỡi ngựa", "trampoline_park": "Công viên & Giải trí",
                "nature_reserve": "Khu bảo tồn", "bowling_alley": "Bowling"},
    "historic": {"memorial": "Đài tưởng niệm", "monument": "Tượng đài", "city_gate": "Cổng thành",
                 "archaeological_site": "Di chỉ khảo cổ", "tomb": "Lăng mộ", "castle": "Thành cổ",
                 "building": "Kiến trúc lịch sử", "ruins": "Di tích", "manor": "Kiến trúc lịch sử",
                 "wayside_shrine": "Cơ sở tín ngưỡng & Tôn giáo"},
    "emergency": {"ambulance_station": "Trạm cấp cứu"},
    "man_made": {"works": "Nhà máy & Xưởng", "water_works": "Nhà máy nước",
                 "wastewater_plant": "Xử lý nước thải", "pumping_station": "Trạm bơm"},
    "industrial": {"factory": "Nhà máy & Xưởng", "depot": "Giao nhận & Kho vận",
                   "warehouse": "Giao nhận & Kho vận", "manufacturing": "Nhà máy & Xưởng",
                   "brewery": "Sản xuất bia", "concrete_plant": "Nhà máy & Xưởng"},
    "building": {"apartments": "Tòa chung cư", "dormitory": "Ký túc xá", "warehouse": "Giao nhận & Kho vận",
                 "industrial": "Cơ sở công nghiệp", "factory": "Nhà máy & Xưởng", "workshop": "Nhà máy & Xưởng",
                 "commercial": "Tòa nhà thương mại", "retail": "Mặt bằng bán lẻ",
                 "kindergarten": "Mầm non", "hotel": "Khách sạn", "school": "Trường học",
                 "university": "Đại học & Cao đẳng", "hospital": "Bệnh viện", "college": "Đại học & Cao đẳng"},
    "landuse": {"residential": "Khu dân cư & Đô thị", "industrial": "Khu sản xuất & Công nghiệp",
                "cemetery": "Nghĩa trang", "plant_nursery": "Vườn ươm", "recreation_ground": "Khu vui chơi",
                "retail": "Khu bán lẻ", "commercial": "Khu thương mại"},
    "place": {"square": "Quảng trường"},
}

# Do not infer a separate hospital or school from the name of a room or block.
NAME_CHECKS = {
    "Thành cổ": r"thanh co|hoang thanh|citadel",
    "Mặt bằng bán lẻ": r"cho |sieu thi|mall|plaza|shop|cua hang|nha sach|mart",
    "Cơ sở trợ giúp xã hội": r"cham soc|bao tro|nuoi duong|xa hoi|can thiep|lang |cai nghien|phuc hoi|khuyet tat",
    "Bệnh viện": r"^(benh vien|hospital|trung tam y te|bv )",
    "Đại học & Cao đẳng": r"^(truong |dai hoc |hoc vien |cao dang )",
    "Trường học": r"^(truong |tieu hoc |trung hoc |pho thong |thcs |thpt |mam non )|school$",
    "Mầm non": r"mam non|nha tre|mau giao|kindergarten",
    "Khách sạn": r"khach san|hotel",
    "Trụ sở công an": r"cong an|canh sat|police|don |doi |phong |tram |cuc |ca[pq] ",
    "Trụ sở chính quyền": r"uy ban|ubnd|hdnd|hanh chinh|thi chinh|chinh quyen|people.s committee",
    "Cơ sở tín ngưỡng & Tôn giáo": r"\b(chua|dinh|den|mieu|tho|thanh|giao|tu|phu|am|nghe|dien|temple|church|cathedral|pagoda|monastery|synagogue|mosque|chapel)\b",
    "Thủy cung": r"thuy cung|aquarium",
    "Khu thương mại": r"thuong mai|shopping|mall|plaza|sieu thi|market|trung tam mua sam",
    "Khu dân cư & Đô thị": r"khu |chung cu|do thi|tap the|biet thu|lien ke|garden|city|residence|park|villa|homes|ky tuc|apartment|town",
    "Ký túc xá": r"ky tuc|ktx|dorm|nha o sinh vien",
}


def site_classification(tags, norm):
    """Return (sector, label, tag) for an additional site or None."""
    if (not norm or tags.get("access") in {"private", "no"} or tags.get("landuse") in {"construction", "military"}
            or tags.get("building") in {"construction", "house"} or tags.get("highway") or tags.get("military")
            or tags.get("public_transport") or tags.get("railway") or tags.get("construction")
            or any(tags.get(k) == "yes" for k in ("proposed", "abandoned", "disused", "demolished"))
            or re.match(r"^(nha (rieng|toi|minh|co|bac|chu|anh|chi|cua|tro)|test|unknown|nhom\s*\d+|p\d+,|ngo \d+)\b", norm)):
        return None
    if (norm in {"thu", "nha", "le tan", "ba ngoai", "san kho ki thuat"}
            or "stories " in norm or re.search(r"^(cong ty|co so san xuat|tiem |cua hang|quan |mat ong)", norm)
            and tags.get("amenity") == "place_of_worship"):
        return None
    for key, rules in SITE_TAGS.items():
        value = tags.get(key)
        label = rules.get(value)
        if not label:
            continue
        if value == "apartments":
            if len(norm) < 2 or not re.search("[a-z]", norm) or "house" in norm:
                return None
        elif len(norm) < 3 or not re.search("[a-z]", norm):
            return None
        if label in NAME_CHECKS and not re.search(NAME_CHECKS[label], norm):
            return None
        sector = "anchor"
        if key in {"shop", "craft"} or value in {"vending_machine", "photo_booth", "retail", "plant_nursery"}:
            sector = "retail"
        if value in {"kindergarten", "childcare", "school", "university", "college"}:
            sector = "education"
        if value in {"hospital", "ambulance_station", "medical_supply", "herbalist", "sauna"}:
            sector = "health"
        return sector, label, (key, value)
    return None
