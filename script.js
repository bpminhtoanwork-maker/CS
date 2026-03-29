// --- DỮ LIỆU ---
let bookings = JSON.parse(localStorage.getItem('v6_bookings')) || [];
const roomsCount = 10;

const save = () => localStorage.setItem('v6_bookings', JSON.stringify(bookings));
const formatVND = (n) => new Intl.NumberFormat('vi-VN').format(n) + 'đ';

// --- SƠ ĐỒ PHÒNG (FIX LỖI TRẠNG THÁI) ---
function renderRooms() {
    const grid = document.getElementById('room-grid');
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    grid.innerHTML = '';

    for (let i = 1; i <= roomsCount; i++) {
        const roomId = `R${i}`;
        
        // Tìm booking đang diễn ra (Hôm nay nằm giữa In và Out)
        const activeBk = bookings.find(b => {
            const cin = new Date(b.checkIn);
            const cout = new Date(b.checkOut);
            return b.roomId === roomId && now >= cin && now < cout;
        });

        // Tìm booking sắp đến trong ngày hôm nay
        const incomingBk = bookings.find(b => b.roomId === roomId && b.checkIn === todayStr && !activeBk);

        let status = 'Trống';
        let cardStyle = 'border-emerald-500 bg-white';
        let guestInfo = '---';
        let badge = '';

        if (activeBk) {
            status = 'Đang ở';
            cardStyle = 'border-red-500 bg-red-50';
            guestInfo = activeBk.name;
            if (activeBk.checkOut === todayStr) badge = '<span class="status-tag bg-orange-500 text-white">Trả phòng hôm nay</span>';
        } else if (incomingBk) {
            status = 'Chờ Check-in';
            cardStyle = 'border-amber-400 bg-amber-50';
            guestInfo = incomingBk.name;
        }

        grid.innerHTML += `
            <div class="room-card border-t-8 p-4 shadow-sm ${cardStyle}">
                <div class="flex justify-between items-start">
                    <span class="text-2xl font-black">${roomId}</span>
                    ${badge}
                </div>
                <p class="text-[10px] font-bold text-slate-400 uppercase mt-2">Khách hàng</p>
                <p class="font-bold text-slate-700 truncate">${guestInfo}</p>
                <p class="text-[10px] italic text-slate-500 mt-auto">${status}</p>
            </div>`;
    }
}

// --- BÁO CÁO LINH HOẠT ---
function toggleFilterUI() {
    const type = document.getElementById('filter-type').value;
    document.getElementById('filter-date').classList.toggle('hidden', type !== 'day');
    document.getElementById('filter-month').classList.toggle('hidden', type !== 'month');
    document.getElementById('filter-year').classList.toggle('hidden', type !== 'year');
    renderReports();
}

function renderReports() {
    const type = document.getElementById('filter-type').value;
    const dateVal = document.getElementById('filter-date').value;
    const monthVal = document.getElementById('filter-month').value;
    const yearVal = document.getElementById('filter-year').value;
    const today = new Date();
    today.setHours(0,0,0,0);

    let filtered = [];
    if (type === 'day') filtered = bookings.filter(b => b.checkIn === dateVal);
    else if (type === 'month') filtered = bookings.filter(b => b.checkIn.startsWith(monthVal));
    else filtered = bookings.filter(b => b.checkIn.startsWith(yearVal));

    // 1. Tính toán số liệu
    let revenue = 0;
    let occupancyNights = 0;
    let sourceMap = { "Facebook": 0, "Zalo": 0, "Booking.com": 0, "Khách quen": 0 };
    
    filtered.forEach(b => {
        revenue += b.totalPrice;
        sourceMap[b.source]++;
        const nights = Math.ceil((new Date(b.checkOut) - new Date(b.checkIn)) / 86400000);
        occupancyNights += nights;
    });

    // 2. Cập nhật UI Số liệu
    document.getElementById('stat-revenue').innerText = formatVND(revenue);
    const totalPossibleNights = (type === 'month' ? 30 : (type === 'day' ? 1 : 365)) * roomsCount;
    document.getElementById('stat-occupancy').innerText = Math.round((occupancyNights / totalPossibleNights) * 100) + "%";
    
    const topSource = Object.keys(sourceMap).reduce((a, b) => sourceMap[a] > sourceMap[b] ? a : b);
    document.getElementById('stat-top-source').innerText = sourceMap[topSource] > 0 ? topSource : "---";

    // 3. Báo cáo 7 ngày tới (Kể từ hôm nay)
    const next7 = new Date(); next7.setDate(today.getDate() + 7);
    const r7Table = document.getElementById('rpt-7days');
    r7Table.innerHTML = '';
    
    bookings.filter(b => {
        const d = new Date(b.checkIn);
        return d >= today && d <= next7;
    }).sort((a,b) => new Date(a.checkIn) - new Date(b.checkIn)).forEach(b => {
        const nights = Math.ceil((new Date(b.checkOut) - new Date(b.checkIn)) / 86400000);
        r7Table.innerHTML += `<tr><td class="p-4 font-bold">${b.name}</td><td>${b.phone}</td><td>${b.roomId}</td><td>${b.checkIn}</td><td>${nights}</td><td class="font-bold">${formatVND(b.totalPrice)}</td></tr>`;
    });

    // 4. Cảnh báo 3 ngày
    const next3 = new Date(); next3.setDate(today.getDate() + 3);
    const warnList = document.getElementById('warning-list');
    warnList.innerHTML = '';
    bookings.filter(b => {
        const d = new Date(b.checkIn);
        return d >= today && d <= next3;
    }).forEach(b => {
        warnList.innerHTML += `<div class="p-3 bg-red-50 border-l-4 border-red-500 rounded text-sm font-bold text-red-700">${b.checkIn}: ${b.name} nhận phòng ${b.roomId}</div>`;
    });

    updateChart(sourceMap);
}

// Khởi tạo các bộ lọc
function initFilters() {
    const mSelect = document.getElementById('filter-month');
    const ySelect = document.getElementById('filter-year');
    const now = new Date();
    
    for(let i=0; i<12; i++) {
        let d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        let v = d.toISOString().substring(0, 7);
        mSelect.innerHTML += `<option value="${v}">Tháng ${d.getMonth()+1}/${d.getFullYear()}</option>`;
    }
    
    for(let i=0; i<3; i++) {
        let y = now.getFullYear() - i;
        ySelect.innerHTML += `<option value="${y}">${y}</option>`;
    }
    document.getElementById('filter-date').value = now.toISOString().split('T')[0];
}

// Cập nhật Biểu đồ có hiển thị %
function updateChart(data) {
    if(window.myChart) window.myChart.destroy();
    const ctx = document.getElementById('sourceChart').getContext('2d');
    const total = Object.values(data).reduce((a, b) => a + b, 0);
    
    window.myChart = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: Object.keys(data),
            datasets: [{
                data: Object.values(data),
                backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ef4444']
            }]
        },
        options: {
            plugins: {
                legend: { position: 'bottom' },
                tooltip: {
                    callbacks: {
                        label: (item) => {
                            const val = item.raw;
                            const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
                            return ` ${item.label}: ${val} khách (${pct}%)`;
                        }
                    }
                }
            }
        }
    });
}

// Chạy khởi tạo
initFilters();
switchTab('booking');