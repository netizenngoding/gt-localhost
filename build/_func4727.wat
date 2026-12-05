 (func $4727 (param $0 i32) (param $1 i32)
  (local $2 i32)
  (local $scratch i32)
  (global.set $global$0
   (local.tee $0
    (i32.sub
     (global.get $global$0)
     (i32.const 16)
    )
   )
  )
  (block $block
   (if
    (i32.ge_s
     (i32.load8_s offset=35
      (local.get $1)
     )
     (i32.const 0)
    )
    (then
     (i32.store offset=8
      (local.get $0)
      (i32.load offset=32
       (local.get $1)
      )
     )
     (i64.store
      (local.get $0)
      (i64.load offset=24 align=4
       (local.get $1)
      )
     )
     (br $block)
    )
   )
   (call $15
    (local.get $0)
    (i32.load offset=24
     (local.get $1)
    )
    (i32.load offset=28
     (local.get $1)
    )
   )
  )
  (i32.store
   (local.tee $1
    (global.get $global$10)
   )
   (i32.const 0)
  )
  (call $fimport$6
   (i32.const 1860)
   (local.get $0)
  )
  (if
   (i32.ne
    (i32.load
     (local.get $1)
    )
    (block (result i32)
     (i32.store
      (local.get $1)
      (i32.const 0)
     )
     (i32.const 1)
    )
   )
   (then
    (if
     (i32.lt_s
      (i32.load8_s offset=11
       (local.get $0)
      )
      (i32.const 0)
     )
     (then
      (call $0
       (i32.load
        (local.get $0)
       )
      )
     )
    )
    (global.set $global$0
     (i32.add
      (local.get $0)
      (i32.const 16)
     )
    )
    (return)
   )
  )
  (call $fimport$4
   (block (result i32)
    (local.set $scratch
     (call $fimport$0)
    )
    (if
     (i32.lt_s
      (i32.load8_s offset=11
       (local.get $0)
      )
      (i32.const 0)
     )
     (then
      (call $0
       (i32.load
        (local.get $0)
       )
      )
     )
    )
    (local.get $scratch)
   )
  )
  (unreachable)
 )