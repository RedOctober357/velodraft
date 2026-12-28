//! Integrate raised IDs into the outer wall. No floating text shells or
//! boolean operations. Read base to rim, with the flat back on your left.
use super::{Face,Options,Pattern,V,quad,torad};
use std::f64::consts::TAU;

pub fn code(id:&str,b:bool)->String{
    let stem=match id{
        "tt"=>"TT","dt"=>"DT","st"=>"ST","brace"=>"BR",
        "cs"=>"CSR","csL"=>"CSL","ss"=>"SSR","ssL"=>"SSL",
        "fb"=>"FBR","fbL"=>"FBL","fc"=>"FCR","fcL"=>"FCL",
        "cbr"=>"CB","sbr"=>"SB",
        id if crate::extra::valid_id(id)=>return format!("{} {}",id.to_ascii_uppercase(),if b{"B"}else{"A"}),
        _=>return String::new(),
    };
    format!("{stem} {}",if b{"B"}else{"A"})
}

fn glyph(c:u8)->[u8;7]{
    // Seven horizontal scanlines, high bit on the left. Straight strokes
    // remain a continuous ridge through adjacent rows and columns.
    match c{
        b'A'=>[14,17,17,31,17,17,17], b'B'=>[30,17,17,30,17,17,30],
        b'C'=>[15,16,16,16,16,16,15], b'D'=>[30,17,17,17,17,17,30],
        b'F'=>[31,16,16,30,16,16,16], b'L'=>[16,16,16,16,16,16,31], b'R'=>[30,17,17,30,20,18,17],
        b'E'=>[31,16,16,30,16,16,31], b'H'=>[17,17,17,31,17,17,17],
        b'J'=>[7,2,2,2,2,18,12], b'N'=>[17,25,25,21,19,19,17],
        b'S'=>[15,16,16,14,1,1,30], b'T'=>[31,4,4,4,4,4,4], b'X'=>[17,17,10,4,10,17,17],
        b'1'=>[4,12,4,4,4,4,14], b'2'=>[14,17,1,2,4,8,31], b'3'=>[30,1,1,14,1,1,30],
        b'4'=>[2,6,10,18,31,2,2], b'5'=>[31,16,16,30,1,1,30], b'6'=>[14,16,16,30,17,17,14],
        b'7'=>[31,1,2,4,8,8,8], b'8'=>[14,17,17,14,17,17,14], _=>[0;7],
    }
}
pub struct Stamp{
    columns:Vec<u8>,center:f64,radians:f64,flip:f64,
    start:f64,pitch:f64,pub top:f64,pub band:usize,
}
impl Stamp{
    pub fn new(p:&Pattern,o:&Options,n:usize,part:usize,relief:f64)->Option<Self>{
        if o.ring||o.body<20.||p.guide_id.is_empty()||n<360{return None}
        let b=p.end=="B";
        let mut columns=vec![];
        for ch in p.guide_id.bytes(){
            if ch==b' '{columns.push(0);continue}
            let rows=glyph(ch);
            for bit in [16,8,4,2,1]{
                let mut mask=0;
                for (i,row) in rows.iter().enumerate(){if row&bit!=0{mask|=1<<i}}
                columns.push(mask);
            }
            columns.push(0);
        }
        columns.pop();
        let start=if b{3.75}else{1.85};
        let cells=(columns.len()+1)as f64;
        let pitch=((o.body-relief-start-0.55)/cells).min(1.24);
        let r=(p.height+p.breadth)/4.+o.wall+o.clearance;
        // Both halves have their own ID. The first is nestled between
        // the two registration marks. The other faces out on the back.
        let degrees=if !o.split{if b{144.}else{216.}}else if part==0{36.}else{225.};
        let step=TAU/n as f64;
        let radians=(1.1/(r*step)).round().clamp(2.,(0.095/step).floor())*step;
        Some(Self{columns,start,pitch,top:start+pitch*cells,center:degrees*TAU/360.,
            radians,flip:if b{-1.}else{1.},band:if b{8}else{4}})
    }
    /// Only the small marked wedge has additional vertices. A zero-height
    /// rim beyond the last glyph blends into the ordinary outer wall.
    pub fn rows(&self,theta:f64,point:impl Fn(f64,f64)->V)->Vec<V>{
        let index=3.-self.flip*torad(theta-self.center)/self.radians;
        if !(-1.0..=7.0).contains(&index){return vec![]}
        let mut vertices=Vec::with_capacity(self.columns.len()*2+2);
        vertices.push(point(self.start,0.));
        for (i,bits) in self.columns.iter().enumerate(){
            let rise=(0..7).filter(|j|bits&(1<<j)!=0).map(|j|{
                let delta=index-j as f64;
                let inside=(0.0..1.0).contains(&delta)&&j<6&&bits&(2<<j)!=0;
                if inside{1.}else{(1.-(delta.abs()-0.31).max(0.)/0.44).clamp(0.,1.)}
            }).fold(0.,f64::max);
            for t in [0.78,1.22]{
                vertices.push(point(self.start+self.pitch*(i as f64+t),rise*(self.pitch*0.52).min(0.5)));
            }
        }
        vertices.push(point(self.top,0.));
        vertices
    }
}

/// Tile a rectangular patch using identical boundary vertices. Fan only at
/// its two outside edges, never through the raised detail.
pub fn join(tris:&mut Vec<Face>,left:&[V],right:&[V],a:V,b:V,c:V,d:V){
    match (left.is_empty(),right.is_empty()){
        (true,true)=>quad(tris,a,b,c,d),
        (false,false)=>for (l,r) in left.windows(2).zip(right.windows(2)){
            quad(tris,l[0],r[0],r[1],l[1])
        },
        (true,false)=>{
            for r in right.windows(2){tris.push([a,r[0],r[1]])}
            tris.push([a,c,d])
        },
        (false,true)=>{
            for l in left.windows(2){tris.push([l[0],b,l[1]])}
            tris.push([d,b,c])
        },
    }
}
