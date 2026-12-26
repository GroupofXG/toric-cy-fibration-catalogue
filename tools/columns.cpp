// Lossless, column-oriented web cache for schema 2 catalogue tables.
// The archive remains the canonical source. See docs/codec.js for the inverse.
#include <algorithm>
#include <array>
#include <charconv>
#include <cstring>
#include <string>
#include <string_view>
#include <unordered_map>
#include <vector>
#include <stdexcept>
#include <cstdio>

using View = std::string_view;
using Row = std::array<View, 16>;
static thread_local std::string out;
static void require(bool valid) {
    if (!valid) throw std::runtime_error("Invalid projection table");
}
static unsigned number(View v) {
    unsigned n;
    auto r=std::from_chars(v.data(),v.data()+v.size(),n);
    require(r.ec==std::errc{} && r.ptr==v.data()+v.size());
    return n;
}
static void varint(unsigned n) {
    while (n>=128) {
        out.push_back(static_cast<char>((n & 127) | 128));
        n >>= 7;
    }
    out.push_back(static_cast<char>(n));
}
static void encode_dict(const std::vector<Row>& rows,int col) {
    std::unordered_map<View,unsigned> freq;
    for(const auto& r:rows) ++freq[r[col]];
    std::vector<std::pair<View,unsigned>> sorted(freq.begin(),freq.end());
    std::sort(sorted.begin(),sorted.end(),[](auto a,auto b){
        return a.second==b.second?a.first<b.first:a.second>b.second;
    });
    varint(sorted.size());
    unsigned i=0;
    for(const auto& pair:sorted) {
        out+=pair.first;
        out+='\n';
        freq[pair.first]=i++;
    }
    for(const auto& r:rows) varint(freq.at(r[col]));
}
// Each invocation processes one file. The result lives until the next call
// on the same thread. The caller checks the input SHA-256 and row count.
extern "C" const char* encode(const char* p,unsigned n,unsigned h,size_t* bytes) {
    try {
        std::vector<Row> rows(n);
        for(auto& r:rows) {
            for(int j=0;j<16;j++) {
                const char* end=std::strchr(p,j==15?'\n':'\t');
                require(end!=nullptr);
                r[j]=View(p,end-p);p=end+1;
            }
            require(number(r[0])==h);
        }
        require(*p==0);
        out="CYF1";
        varint(n);varint(h);
        unsigned prev=0;
        for(const auto& r:rows) {
            unsigned slot=number(r[1]);
            require(slot>=prev);
            varint(slot-prev);prev=slot;
        }
        for(int j:{2,3,4,5,8,13})for(const auto& r:rows)varint(number(r[j]));
        for(int j:{9,10,12,14,15})encode_dict(rows,j);
        *bytes=out.size();
        return out.data();
    } catch(const std::exception& e) {
        std::fprintf(stderr,"%s\n",e.what());
        return nullptr;
    }
}
